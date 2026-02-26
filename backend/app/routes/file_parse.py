"""
File Parse API - Extract text from uploaded files for reference learning
"""

import io
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from app.dependencies import get_current_user
from app.models.user import User

router = APIRouter()

MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB
SUPPORTED_TYPES = {
    "text/plain": "txt",
    "text/markdown": "md",
    "application/pdf": "pdf",
    "application/epub+zip": "epub",
    # Some browsers send these for epub
    "application/octet-stream": "binary",
}


def _extract_txt(content: bytes) -> str:
    for encoding in ("utf-8", "utf-8-sig", "cp949", "euc-kr", "latin-1"):
        try:
            return content.decode(encoding)
        except (UnicodeDecodeError, LookupError):
            continue
    return content.decode("utf-8", errors="replace")


def _extract_pdf(content: bytes) -> str:
    from pypdf import PdfReader
    reader = PdfReader(io.BytesIO(content))
    pages = []
    for page in reader.pages:
        text = page.extract_text()
        if text:
            pages.append(text.strip())
    return "\n\n".join(pages)


def _extract_epub(content: bytes) -> str:
    import ebooklib
    from ebooklib import epub
    from bs4 import BeautifulSoup

    book = epub.read_epub(io.BytesIO(content))
    chapters = []
    for item in book.get_items():
        if item.get_type() == ebooklib.ITEM_DOCUMENT:
            soup = BeautifulSoup(item.get_content(), "html.parser")
            text = soup.get_text(separator="\n", strip=True)
            if text:
                chapters.append(text)
    return "\n\n".join(chapters)


@router.post("/parse-file")
async def parse_file(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    """
    파일에서 텍스트 추출 (TXT, PDF, EPUB 지원)

    Returns: { text, filename, char_count, format }
    """
    content = await file.read()

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="파일 크기는 10MB를 초과할 수 없습니다",
        )

    filename = file.filename or "unknown"
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""

    try:
        if ext in ("txt", "md"):
            text = _extract_txt(content)
        elif ext == "pdf":
            text = _extract_pdf(content)
        elif ext == "epub":
            text = _extract_epub(content)
        else:
            # content-type 기반 폴백
            ct = (file.content_type or "").lower()
            if "pdf" in ct:
                text = _extract_pdf(content)
            elif "epub" in ct:
                text = _extract_epub(content)
            else:
                text = _extract_txt(content)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"파일을 읽을 수 없습니다: {str(e)}",
        )

    if not text.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="파일에서 텍스트를 추출할 수 없습니다",
        )

    # Truncate to ~50k chars to keep AI context manageable
    MAX_CHARS = 50_000
    truncated = len(text) > MAX_CHARS
    if truncated:
        text = text[:MAX_CHARS]

    return {
        "text": text,
        "filename": filename,
        "char_count": len(text),
        "format": ext,
        "truncated": truncated,
    }
