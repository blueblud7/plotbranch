import { projectsApi, branchesApi, charactersApi, worldRulesApi } from '@/lib/api-client';

export interface WizardData {
  title: string;
  genre?: string;
  synopsis?: string;
  heroName?: string;
  heroRole?: string;
  heroTraits?: string[];
  heroDesc?: string;
  worldSetting?: string;
  worldRules?: string;
  pov?: string;
  tone?: string;
  styleNote?: string;
}

/**
 * Creates a full project from wizard data:
 * project + main branch + character + world rules + style profile.
 * Returns the created projectId.
 */
export async function createProjectFromWizardData(data: WizardData): Promise<string> {
  const projRes = await projectsApi.createProject({
    title: data.title,
    description: data.synopsis || undefined,
    genre: data.genre || undefined,
  });
  const projectId: string = projRes.data.id;

  await branchesApi.createBranch({ project_id: projectId, name: '메인', is_main: true });

  if (data.heroName?.trim()) {
    await charactersApi.createCharacter({
      project_id: projectId,
      name: data.heroName,
      profile_json: {
        role: data.heroRole || '주인공',
        personality: { traits: data.heroTraits || [] },
        notes: data.heroDesc || undefined,
      },
    });
  }

  if (data.worldSetting?.trim()) {
    await worldRulesApi.createWorldRule({
      project_id: projectId,
      category: 'geography',
      title: '배경 설정',
      rule_text: data.worldSetting,
    });
  }

  if (data.worldRules?.trim()) {
    await worldRulesApi.createWorldRule({
      project_id: projectId,
      category: 'general',
      title: '핵심 세계관 규칙',
      rule_text: data.worldRules,
    });
  }

  if (data.pov || data.tone || data.styleNote) {
    await worldRulesApi.createWorldRule({
      project_id: projectId,
      category: '_ai_style',
      title: 'AI 문체 프로필',
      rule_text: JSON.stringify({
        pov: data.pov,
        tone: data.tone,
        sentence_style: '중문 위주',
        summary: [data.pov, data.tone, data.styleNote].filter(Boolean).join(', '),
      }),
    });
  }

  return projectId;
}
