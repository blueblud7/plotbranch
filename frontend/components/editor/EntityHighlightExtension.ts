import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';

export interface EntityItem {
  id: string;
  name: string;
  type: 'character' | 'location';
  aliases?: string;
  data: Record<string, any>;
}

type OnEntityClickFn = (entity: EntityItem, position: { x: number; y: number }) => void;

const entityHighlightKey = new PluginKey('entityHighlight');

function buildDecorations(doc: any, entities: EntityItem[]): DecorationSet {
  if (!entities.length) return DecorationSet.empty;

  // Sort by name length descending so longer names match first
  const sorted = [...entities].filter((e) => e.name.length >= 2).sort((a, b) => b.name.length - a.name.length);

  const decorations: Decoration[] = [];

  doc.descendants((node: any, pos: number) => {
    if (!node.isText) return;
    const text = node.text as string;

    for (const entity of sorted) {
      const names = [entity.name];
      if (entity.aliases) {
        names.push(...entity.aliases.split(',').map((a: string) => a.trim()).filter((a: string) => a.length >= 2));
      }

      for (const name of names) {
        if (name.length < 2) continue;
        // Escape regex special chars
        const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escaped, 'g');
        let match: RegExpExecArray | null;
        while ((match = regex.exec(text)) !== null) {
          const from = pos + match.index;
          const to = from + name.length;
          decorations.push(
            Decoration.inline(from, to, {
              class: `entity-highlight entity-${entity.type}`,
              'data-entity-id': entity.id,
              'data-entity-type': entity.type,
              'data-entity-name': entity.name,
            })
          );
        }
      }
    }
  });

  return DecorationSet.create(doc, decorations);
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    entityHighlight: {
      setEntityList: (entities: EntityItem[]) => ReturnType;
    };
  }
}

export const EntityHighlightExtension = Extension.create({
  name: 'entityHighlight',

  addStorage() {
    return {
      entities: [] as EntityItem[],
      onEntityClick: null as OnEntityClickFn | null,
      debounceTimer: null as ReturnType<typeof setTimeout> | null,
    };
  },

  addCommands() {
    return {
      setEntityList:
        (entities: EntityItem[]) =>
        ({ dispatch, state, view }: any) => {
          this.storage.entities = entities;
          const decorations = buildDecorations(state.doc, entities);
          if (dispatch) {
            const tr = state.tr.setMeta(entityHighlightKey, { decorations });
            view.dispatch(tr);
          }
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    const storage = this.storage;

    return [
      new Plugin({
        key: entityHighlightKey,

        state: {
          init(_, { doc }) {
            return DecorationSet.empty;
          },
          apply(tr, oldSet) {
            const meta = tr.getMeta(entityHighlightKey);
            if (meta?.decorations) {
              return meta.decorations;
            }
            // If document changed, schedule a rebuild via the storage debounce
            if (tr.docChanged && storage.entities.length > 0) {
              // Map existing decorations through the transaction
              return oldSet.map(tr.mapping, tr.doc);
            }
            return oldSet;
          },
        },

        props: {
          decorations(state) {
            return this.getState(state);
          },

          handleClick(view, _pos, event) {
            const target = event.target as HTMLElement;
            const highlight = target.closest('.entity-highlight') as HTMLElement | null;
            if (!highlight) return false;

            const entityId = highlight.getAttribute('data-entity-id');
            const entityName = highlight.getAttribute('data-entity-name');
            const entities: EntityItem[] = storage.entities;
            const entity = entities.find((e) => e.id === entityId || e.name === entityName);
            if (!entity) return false;

            const onEntityClick = storage.onEntityClick as OnEntityClickFn | null;
            if (onEntityClick) {
              const rect = highlight.getBoundingClientRect();
              onEntityClick(entity, { x: rect.left, y: rect.bottom + 8 });
            }
            return true;
          },
        },
      }),
    ];
  },
});

export function setEntityClickHandler(
  editor: any,
  handler: OnEntityClickFn
) {
  if (editor?.storage?.entityHighlight) {
    editor.storage.entityHighlight.onEntityClick = handler;
  }
}
