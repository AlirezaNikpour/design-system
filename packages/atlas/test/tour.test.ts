import { describe, expect, it } from 'vitest';
import { analyzeProject, fileReading, filterCleanManifest, projectTrails } from '../src/index.ts';

function scan(files: Record<string, string>) {
  return analyzeProject(Object.entries(files).map(([path, content]) => ({ path, content })));
}

describe('project tour', () => {
  it('follows a real request to its handler and the data it uses, without query values', () => {
    const project = scan({
      'src/pages/orders.tsx': `import { loadOrders } from '../client';`,
      'src/client.ts': `export const loadOrders = () => fetch('/orders?customer=private');`,
      'server.ts': `import { listOrders } from './orders';\napp.get('/orders', listOrders);`,
      'orders.ts': `export function listOrders() {}`,
      'orders.test.ts': `import {listOrders} from './orders';`,
      'orders.sql': 'CREATE TABLE orders (id int);',
    });
    const trails = projectTrails(project);
    expect(trails.tour.slice(-3)).toEqual(['src/client.ts', 'server.ts', 'orders.ts']);
    expect(trails.checks).toEqual(['orders.test.ts']);
    const read = (p: string) =>
      fileReading(
        project,
        project.files.find((f) => f.path === p)!,
      );
    expect(read('src/client.ts').purpose).toContain('asks the server');
    expect(read('src/client.ts').facts[0]).toMatchObject({
      path: 'server.ts',
      text: expect.stringContaining('/orders'),
    });
    expect(JSON.stringify(read('src/client.ts'))).not.toContain('private');
    expect(read('server.ts').purpose).toContain('/orders');
    expect(read('orders.ts').purpose).toContain('listOrders');
    expect(read('orders.sql').facts[0]?.text).toContain('orders');
  });

  it('links individual recipes, networks and pipeline jobs without adding code imports', () => {
    const project = filterCleanManifest(
      scan({
        'server/Containerfile': `FROM node:22 AS compile
WORKDIR /app
COPY . .
RUN npm ci && \\
    npm run build
FROM node:22-slim
COPY --from=compile /app/dist /dist
EXPOSE 3000
CMD ["node", "/dist/start.js", "--password", "private"]`,
        'client/Dockerfile': 'FROM nginx\n',
        'deploy/compose.yaml': `services:
  api:
    build: { context: ../server, dockerfile: Containerfile }
    ports: ["8080:3000"]
    depends_on: [db]
    networks: [private_net, edge]
  db:
    image: postgres:16
    networks: { private_net: {} }
networks:
  private_net: { internal: true }
  edge: { external: true, name: gateway }`,
        '.github/workflows/run.yml': `on: {push: {branches: [main]}}
jobs:
  check:
    steps: [{run: npm test}]
  launch:
    needs: check
    steps:
      - working-directory: deploy
        run: docker compose up -d`,
        '.github/workflows/client.yml': `on: workflow_dispatch
jobs:
  package:
    steps:
      - uses: docker/build-push-action@v6
        with: { context: ./client, push: true }`,
        'tmp/output.log': 'noise',
      }),
    );
    const read = (p: string) =>
      fileReading(
        project,
        project.files.find((f) => f.path === p)!,
      );
    const recipe = read('server/Containerfile');
    expect(recipe.facts.map((s) => s.line)).toEqual([1, 2, 3, 4, 6, 7, 8, 9]);
    expect(recipe.facts.at(-1)?.text).toContain('node /dist/start.js');
    expect(JSON.stringify(recipe.facts)).not.toContain('private');
    expect([...new Set(recipe.related.map((s) => s.path).filter(Boolean))]).toEqual([
      'deploy/compose.yaml',
      '.github/workflows/run.yml',
    ]);
    expect(recipe.related[0]?.text).toContain('Joins private_net and edge');
    expect(recipe.related.some((s) => s.text.includes('does not create this network'))).toBe(true);
    expect(recipe.related.some((s) => s.text.includes('isolated'))).toBe(true);
    expect(
      read('client/Dockerfile')
        .related.map((s) => s.path)
        .filter(Boolean),
    ).toEqual(['.github/workflows/client.yml']);
    const plan = read('deploy/compose.yaml')
      .facts.map((s) => s.text)
      .join(' ');
    expect(plan).toContain('host port 8080 to port 3000');
    expect(plan).toContain('Starts after db');
    expect(plan).toContain('api and db can reach one another');
    expect(plan).toContain('isolated');
    expect(plan).toContain('Reuses an existing network called gateway');
    expect(read('.github/workflows/run.yml').facts[0]?.text).toContain('main');
    expect(project.totalEdges).toBe(0);
    expect(project.insights?.perspectives?.find((p) => p.id === 'ship')?.edges).toEqual(
      expect.arrayContaining([
        { from: 'github-actions', to: 'compose', count: 1 },
        { from: 'compose', to: 'docker', count: 1 },
        { from: 'github-actions', to: 'docker', count: 1 },
      ]),
    );
  });

  it('does not invent links for unrelated, dynamic or unreadable files', () => {
    const project = scan({
      Dockerfile: 'FROM scratch',
      'app/Dockerfile': 'FROM python',
      'compose.yml': 'services: {api: {build: ./app}, worker: {network_mode: none}}',
      'broken/compose.yml': 'services: [',
      '.github/workflows/deploy.yml':
        'jobs: {check: {steps: [{run: npm test}, {run: docker build -f $FILE .}]}}',
      '.gitlab-ci.yml': 'build:\n  script: docker build -f app/Dockerfile .',
    });
    const read = (p: string) =>
      fileReading(
        project,
        project.files.find((f) => f.path === p)!,
      );
    expect(read('Dockerfile').related.every((s) => !s.path)).toBe(true);
    expect([
      ...new Set(
        read('app/Dockerfile')
          .related.map((s) => s.path)
          .filter(Boolean),
      ),
    ]).toEqual(['compose.yml', '.gitlab-ci.yml']);
    expect(read('compose.yml').facts.at(-1)?.text).toContain('Only api');
    expect(read('broken/compose.yml').facts).toEqual([]);
    expect(read('.github/workflows/deploy.yml').facts.some((s) => s.text.includes('deploy'))).toBe(
      false,
    );
    const snapshot = JSON.parse(JSON.stringify(project));
    for (const f of snapshot.files) {
      delete f.observations;
      delete f.deliveryRole;
    }
    expect(projectTrails(snapshot).deployment).toContain('Dockerfile');
    expect(fileReading(snapshot, snapshot.files[0]).purpose).toBeTruthy();
    const withFixture = scan({
      'vercel.json': '{"cleanUrls":true}',
      'test/fixtures/site/vercel.json': '{"cleanUrls":true}',
      'src/index.ts': 'export const n = 1;',
    });
    expect(projectTrails(withFixture).deployment).toEqual(['vercel.json']);
    expect(
      fileReading(
        withFixture,
        withFixture.files.find((f) => f.path === 'vercel.json')!,
      ).facts[0]?.text,
    ).toContain('without typing .html');
  });
});
