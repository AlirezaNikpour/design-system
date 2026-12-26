import type {
  AtlasFile,
  AtlasPerspective,
  AtlasPerspectiveId,
  AtlasProjectKind,
  AtlasProjectProfile,
} from './types.ts';

export interface AtlasPlannerQuestion {
  id: string;
  question: string;
  answer: string;
  perspective: AtlasPerspectiveId;
}

function perspectiveOf(
  perspectives: readonly AtlasPerspective[],
  id: AtlasPerspectiveId,
): AtlasPerspective | undefined {
  return perspectives.find((item) => item.id === id);
}

function answerFrom(perspective: AtlasPerspective | undefined, fallback: string): string {
  if (!perspective || perspective.nodes.length === 0) return fallback;
  const parts = perspective.nodes
    .filter((node) => node.id !== 'open')
    .slice(0, 3)
    .map((node) => `${node.label} (${node.files.length})`);
  if (parts.length === 0) return perspective.nodes[0]?.detail || fallback;
  return parts.join(' · ');
}

function kindQuestion(kind: AtlasProjectKind): {
  question: string;
  perspective: AtlasPerspectiveId;
} {
  switch (kind) {
    case 'api':
    case 'laravel':
    case 'django':
    case 'rails':
    case 'mcp':
      return { question: 'What happens on a call?', perspective: 'journey' };
    case 'mobile':
    case 'desktop':
    case 'pwa':
      return { question: 'What stays on the device?', perspective: 'sync' };
    case 'game':
    case 'unity':
    case 'godot':
    case 'unreal':
    case 'xr':
      return { question: 'What keeps the session moving?', perspective: 'schedule' };
    case 'infra':
    case 'terraform':
    case 'kubernetes':
    case 'helm':
    case 'ansible':
    case 'gitops':
      return { question: 'What actually runs after apply?', perspective: 'topology' };
    case 'library':
    case 'sdk':
    case 'design-system':
      return { question: 'How does a change become a release?', perspective: 'release' };
    case 'ml':
    case 'eval':
    case 'research':
    case 'rag':
      return { question: 'How do we know a change worked?', perspective: 'experiment' };
    case 'payments':
    case 'commerce':
    case 'shopify':
    case 'ledger':
    case 'wallet':
    case 'pos':
      return { question: 'Where does money move?', perspective: 'money' };
    case 'healthcare':
    case 'robotics':
    case 'industrial':
    case 'embedded':
      return { question: 'What can cause harm?', perspective: 'safety' };
    case 'cli':
    case 'linter':
    case 'devtools':
      return { question: 'What does a person run first?', perspective: 'firstrun' };
    default:
      return { question: 'What does this project promise?', perspective: 'promise' };
  }
}

/** Questions a developer should ask of this project, with the view that answers each one. */
export function plannerQuestions(
  profile: AtlasProjectProfile,
  perspectives: readonly AtlasPerspective[],
  files: readonly AtlasFile[] = [],
): AtlasPlannerQuestion[] {
  const specific = kindQuestion(profile.kind);
  const drafts: Array<{
    id: string;
    question: string;
    perspective: AtlasPerspectiveId;
    fallback: string;
  }> = [
    {
      id: 'what',
      question: 'What is this project?',
      perspective: 'purpose',
      fallback: profile.summary,
    },
    {
      id: 'start',
      question: 'How does a new person get it running?',
      perspective: 'firstrun',
      fallback: 'Start with the setup notes, manifests, and the command that launches the project.',
    },
    {
      id: 'kind',
      question: specific.question,
      perspective: specific.perspective,
      fallback: profile.summary,
    },
    {
      id: 'change',
      question: 'What is risky to change?',
      perspective: 'change',
      fallback: 'Look at the files many other files depend on before editing them.',
    },
    {
      id: 'outside',
      question: 'What does it need from outside this repo?',
      perspective: perspectives.some((item) => item.id === 'integrations')
        ? 'integrations'
        : 'outside',
      fallback: 'Check hosts, packages, secrets, and services the project expects to find.',
    },
    {
      id: 'unsure',
      question:
        profile.confidence === 'low' || profile.kind === 'mixed'
          ? 'What could Atlas not read clearly?'
          : 'What should a reviewer still ask?',
      perspective: profile.confidence === 'low' ? 'questions' : 'gaps',
      fallback:
        files.length === 0
          ? 'Atlas needs the project files before it can answer.'
          : `${files.length} files were read. Open the gaps view for what is missing.`,
    },
  ];

  const seen = new Set<string>();
  const questions: AtlasPlannerQuestion[] = [];
  for (const draft of drafts) {
    if (seen.has(draft.perspective)) continue;
    seen.add(draft.perspective);
    const perspective = perspectiveOf(perspectives, draft.perspective);
    questions.push({
      id: draft.id,
      question: draft.question,
      answer: draft.id === 'what' ? profile.summary : answerFrom(perspective, draft.fallback),
      perspective: perspective ? draft.perspective : 'purpose',
    });
  }
  return questions.slice(0, 6);
}
