import { describe, expect, it } from 'vitest';
import {
  analyzeProject,
  detectProjectProfile,
  isNoisePath,
  plannerQuestions,
  recommendedPerspectives,
  type AtlasInputFile,
} from '../src/index.ts';

const NOW = new Date('2026-01-01T00:00:00Z');

function analyze(files: AtlasInputFile[]) {
  return analyzeProject(files, { now: NOW, projectName: 'sample' });
}

describe('project kind and perspectives', () => {
  it('reads a FastAPI service as an API project and builds planning views', () => {
    const manifest = analyze([
      { path: 'pyproject.toml', content: '[project]\nname = "svc"\ndependencies = ["fastapi"]\n' },
      {
        path: 'backend/api/app.py',
        content: 'from fastapi import FastAPI\nfrom backend.core import config\napp = FastAPI()\n',
      },
      { path: 'backend/core/config.py', content: 'DEBUG = True\n' },
      { path: 'backend/models/user.py', content: 'class User: pass\n' },
      { path: 'frontend/pages/app.js', content: 'export const app = 1;\n' },
      {
        path: 'backend/services/work.py',
        content: Array.from({ length: 40 }, (_, i) => `x_${i} = ${i}`).join('\n'),
      },
    ]);
    expect(manifest.insights?.profile?.kind).toBe('api');
    expect(isNoisePath('backend/tools/comfyui_tools.py.bak-20261221-005338')).toBe(true);
    expect(manifest.insights?.perspectives?.map((item) => item.id)).toEqual(
      expect.arrayContaining([
        'shape',
        'systems',
        'surface',
        'journey',
        'contracts',
        'boundaries',
        'gravity',
        'data',
        'proof',
        'start',
        'outside',
        'impact',
        'gaps',
      ]),
    );
    expect(
      manifest.insights?.perspectives?.find((item) => item.id === 'journey')?.nodes[0]?.label,
    ).toBe('Entry');
    expect(manifest.insights?.perspectives?.find((item) => item.id === 'journey')?.label).toBe(
      'Request',
    );
    expect(manifest.insights?.profile?.facets).toBeDefined();
    expect(manifest.story.facts.some((fact) => fact.startsWith('Atlas reads this as '))).toBe(true);
    expect(manifest.insights?.perspectives?.find((item) => item.id === 'surface')?.label).toBe(
      'Callers',
    );
    expect(manifest.insights?.systems.nodes.map((node) => node.id)).toEqual(
      expect.arrayContaining(['backend/api', 'backend/core']),
    );
  });

  it('reads a Go module layout as separate command and internal systems', () => {
    const manifest = analyze([
      { path: 'go.mod', content: 'module example.com/tool\n' },
      { path: 'cmd/server/main.go', content: 'package main\nfunc main() {}\n' },
      { path: 'internal/auth/guard.go', content: 'package auth\n' },
      { path: 'internal/store/db.go', content: 'package store\n' },
    ]);
    const ids = manifest.insights?.systems.nodes.map((node) => node.id) ?? [];
    expect(ids).toEqual(expect.arrayContaining(['cmd/server', 'internal/auth', 'internal/store']));
    expect(manifest.files.find((file) => file.path === 'cmd/server/main.go')?.role).toBe('script');
  });

  it('classifies notebooks, GraphQL, C++, and shell files', () => {
    const manifest = analyze([
      { path: 'notebooks/train.ipynb', content: '{}' },
      { path: 'schema.graphql', content: 'type Query { ok: Boolean }' },
      { path: 'src/engine.cpp', content: 'int main() { return 0; }' },
      { path: 'scripts/build.sh', content: 'echo hi\n' },
      { path: 'dbt_project.yml', content: 'name: warehouse\n' },
    ]);
    const role = (path: string) => manifest.files.find((file) => file.path === path)?.role;
    expect(role('notebooks/train.ipynb')).toBe('data');
    expect(role('schema.graphql')).toBe('schema');
    expect(role('src/engine.cpp')).toBe('lib');
    expect(role('scripts/build.sh')).toBe('script');
    expect(manifest.stack.map((item) => item.id)).toEqual(expect.arrayContaining(['dbt', 'cpp']));
    expect(detectProjectProfile(manifest.files, manifest.stack).kind).toBe('data');
  });

  it('reads a Terraform tree as infrastructure', () => {
    const files: AtlasInputFile[] = [
      { path: 'main.tf', content: 'resource "null_resource" "x" {}' },
      { path: 'variables.tf', content: 'variable "region" {}' },
      { path: 'outputs.tf', content: 'output "id" { value = 1 }' },
      { path: 'modules/net/main.tf', content: 'resource "null_resource" "n" {}' },
    ];
    const manifest = analyze(files);
    expect(manifest.insights?.profile?.kind).toBe('terraform');
    expect(manifest.insights?.profile?.facets).toEqual(expect.arrayContaining(['infra']));
    expect(manifest.insights?.perspectives?.some((item) => item.id === 'ship')).toBe(true);
    expect(manifest.insights?.perspectives?.find((item) => item.id === 'shape')?.label).toBe(
      'Stack',
    );
  });

  it('reads a package with a public entry as a library', () => {
    const manifest = analyze([
      { path: 'package.json', content: '{"name":"kit","main":"src/index.ts"}' },
      { path: 'src/index.ts', content: 'export { greet } from "./greet";\n' },
      { path: 'src/greet.ts', content: 'export const greet = () => "hi";\n' },
      { path: 'examples/basic.ts', content: 'import { greet } from "../src/index";\ngreet();\n' },
      { path: 'README.md', content: '# kit\n' },
    ]);
    expect(manifest.insights?.profile?.kind).toBe('library');
    expect(manifest.insights?.perspectives?.find((item) => item.id === 'surface')?.label).toBe(
      'Public API',
    );
    expect(manifest.insights?.perspectives?.find((item) => item.id === 'shape')?.label).toBe(
      'Package',
    );
    expect(manifest.insights?.perspectives?.some((item) => item.id === 'contracts')).toBe(true);
    expect(manifest.insights?.perspectives?.find((item) => item.id === 'journey')?.label).toBe(
      'Call path',
    );
  });

  it('reads a native Android tree as a mobile app', () => {
    const manifest = analyze([
      { path: 'app/src/main/AndroidManifest.xml', content: '<manifest />' },
      { path: 'app/src/main/java/MainActivity.kt', content: 'class MainActivity\n' },
    ]);
    expect(manifest.insights?.profile?.kind).toBe('mobile');
    expect(manifest.insights?.perspectives?.find((item) => item.id === 'shape')?.label).toBe('App');
  });

  it('reads a docs site and a Helm chart as their own kinds', () => {
    const docs = analyze([
      { path: 'mkdocs.yml', content: 'site_name: Handbook\n' },
      { path: 'docs/index.md', content: '# Handbook\n' },
      { path: 'docs/guide.md', content: '# Guide\n' },
    ]);
    expect(docs.insights?.profile?.kind).toBe('docs');

    const helm = analyze([
      { path: 'Chart.yaml', content: 'name: web\nversion: 0.1.0\n' },
      { path: 'values.yaml', content: 'replicaCount: 1\n' },
      { path: 'templates/deploy.yaml', content: 'kind: Deployment\n' },
    ]);
    expect(helm.insights?.profile?.kind).toBe('helm');
    expect(helm.insights?.profile?.facets).toEqual(expect.arrayContaining(['infra']));
  });

  it('reads a Flutter tree as a mobile app', () => {
    const manifest = analyze([
      { path: 'pubspec.yaml', content: 'name: app\ndependencies:\n  flutter:\n    sdk: flutter\n' },
      { path: 'lib/main.dart', content: 'void main() {}\n' },
      { path: 'lib/screens/home.dart', content: 'class Home {}\n' },
    ]);
    expect(manifest.insights?.profile?.kind).toBe('mobile');
  });

  it('reads firmware and a browser extension as their own kinds', () => {
    const firmware = analyze([
      { path: 'platformio.ini', content: '[env:uno]\nplatform = atmelavr\n' },
      { path: 'src/main.ino', content: 'void setup() {}\nvoid loop() {}\n' },
    ]);
    expect(firmware.insights?.profile?.kind).toBe('embedded');

    const extension = analyze([
      {
        path: 'manifest.json',
        content:
          '{"manifest_version":3,"name":"helper","background":{"service_worker":"background.js"}}',
      },
      { path: 'background.js', content: 'chrome.runtime.onInstalled.addListener(() => {});\n' },
      { path: 'content.js', content: 'document.title = "helper";\n' },
    ]);
    expect(extension.insights?.profile?.kind).toBe('extension');
    expect(extension.insights?.perspectives?.find((item) => item.id === 'surface')?.label).toBe(
      'Hooks',
    );
  });

  it('reads a VS Code plugin from its package manifest', () => {
    const manifest = analyze([
      {
        path: 'package.json',
        content: JSON.stringify({
          name: 'hello-ext',
          engines: { vscode: '^1.80.0' },
          main: './out/extension.js',
        }),
      },
      { path: 'src/extension.ts', content: 'export function activate() {}\n' },
    ]);
    expect(manifest.stack.map((item) => item.id)).toContain('vscode');
    expect(manifest.insights?.profile?.kind).toBe('plugin');
  });

  it('reads WordPress, Solidity, and a Discord bot as their own kinds', () => {
    const cms = analyze([
      { path: 'wp-config.php', content: '<?php\n' },
      { path: 'wp-content/themes/site/style.css', content: '/* theme */\n' },
      { path: 'wp-content/themes/site/functions.php', content: '<?php\n' },
    ]);
    expect(cms.insights?.profile?.kind).toBe('cms');

    const chain = analyze([
      { path: 'foundry.toml', content: '[profile.default]\n' },
      { path: 'src/Vault.sol', content: 'contract Vault {}\n' },
      { path: 'test/Vault.t.sol', content: 'contract VaultTest {}\n' },
    ]);
    expect(chain.insights?.profile?.kind).toBe('chain');
    expect(chain.insights?.perspectives?.some((item) => item.id === 'gaps')).toBe(true);

    const bot = analyze([
      {
        path: 'package.json',
        content: JSON.stringify({ name: 'helper', dependencies: { 'discord.js': '^14.0.0' } }),
      },
      { path: 'src/bot.js', content: "const { Client } = require('discord.js');\n" },
      { path: 'src/commands/ping.js', content: 'module.exports = () => "pong";\n' },
    ]);
    expect(bot.stack.map((item) => item.id)).toContain('discord');
    expect(bot.insights?.profile?.kind).toBe('bot');
    expect(bot.insights?.perspectives?.find((item) => item.id === 'surface')?.label).toBe(
      'Commands',
    );
  });

  it('builds start, outside, impact, and language views for a mixed repo', () => {
    const manifest = analyze([
      { path: 'src/index.ts', content: "import { load } from './load';\nload();\n" },
      {
        path: 'src/load.ts',
        content:
          "import axios from 'axios';\nimport { save } from './save';\nexport const load = () => save();\n",
      },
      { path: 'src/save.py', content: 'def save():\n    return 1\n' },
      { path: 'scripts/once.ts', content: 'export const once = 1;\n' },
      { path: 'README.md', content: '# mixed\n' },
    ]);
    const ids = manifest.insights?.perspectives?.map((item) => item.id) ?? [];
    expect(ids).toEqual(
      expect.arrayContaining(['start', 'outside', 'impact', 'gaps', 'languages']),
    );
    expect(
      manifest.insights?.perspectives?.find((item) => item.id === 'outside')?.nodes.length,
    ).toBeGreaterThan(0);
    expect(ids).toEqual(expect.arrayContaining(['brief', 'runtime', 'local', 'seams']));
    expect(manifest.insights?.perspectives?.find((item) => item.id === 'brief')?.label).toBe(
      'Brief',
    );
  });

  it('reads ML, hardware, robotics, and a storefront as their own kinds', () => {
    const ml = analyze([
      {
        path: 'requirements.txt',
        content: 'torch\n',
      },
      { path: 'train.py', content: 'import torch\n' },
      { path: 'data/train.csv', content: 'x,y\n1,2\n' },
      { path: 'models/readme.md', content: '# models\n' },
    ]);
    expect(ml.insights?.profile?.kind).toBe('ml');
    expect(ml.insights?.perspectives?.find((item) => item.id === 'shape')?.label).toBe('Training');

    const hardware = analyze([
      { path: 'rtl/top.sv', content: 'module top; endmodule\n' },
      { path: 'constraints/pins.xdc', content: 'set_property\n' },
      { path: 'tb/top_tb.sv', content: 'module top_tb; endmodule\n' },
    ]);
    expect(hardware.insights?.profile?.kind).toBe('hardware');
    expect(hardware.insights?.perspectives?.find((item) => item.id === 'surface')?.label).toBe(
      'Pins',
    );

    const robot = analyze([
      { path: 'package.xml', content: '<package><name>arm</name></package>\n' },
      { path: 'urdf/arm.urdf', content: '<robot name="arm" />\n' },
      {
        path: 'launch/bringup.launch.py',
        content: 'def generate_launch_description():\n    pass\n',
      },
    ]);
    expect(robot.insights?.profile?.kind).toBe('robotics');

    const shop = analyze([
      { path: 'layout/theme.liquid', content: '{{ content_for_layout }}\n' },
      { path: 'templates/product.liquid', content: '{{ product.title }}\n' },
      { path: 'sections/header.liquid', content: '<header></header>\n' },
    ]);
    expect(shop.insights?.profile?.kind).toBe('shopify');
    expect(shop.insights?.perspectives?.some((item) => item.id === 'brief')).toBe(true);

    const planned = analyze([
      { path: 'src/index.ts', content: "import { loadConfig } from './config';\nloadConfig();\n" },
      { path: 'src/config.ts', content: 'export const loadConfig = () => process.env.API_URL;\n' },
      { path: 'src/store.ts', content: 'export const store = { users: [] };\n' },
      {
        path: 'src/user-store.ts',
        content: "import { store } from './store';\nexport const users = store;\n",
      },
      { path: 'src/auth-guard.ts', content: 'export const guard = () => true;\n' },
    ]);
    const plannedIds = planned.insights?.perspectives?.map((item) => item.id) ?? [];
    expect(plannedIds).toEqual(
      expect.arrayContaining(['state', 'control', 'words', 'plan', 'unknown']),
    );
  });

  it('reads agent, realtime, operator, and search trees as their own kinds', () => {
    const agent = analyze([
      {
        path: 'package.json',
        content: JSON.stringify({ name: 'helper', dependencies: { openai: '^4.0.0' } }),
      },
      {
        path: 'src/agents/planner.ts',
        content: "import OpenAI from 'openai';\nexport const plan = 1;\n",
      },
      { path: 'src/prompts/system.ts', content: 'export const system = "You are helpful";\n' },
      { path: 'src/tools/search.ts', content: 'export const search = () => [];\n' },
      { path: 'src/api/chat.ts', content: 'export const chat = () => null;\n' },
    ]);
    expect(agent.insights?.profile?.kind).toBe('agent');
    expect(agent.insights?.perspectives?.find((item) => item.id === 'shape')?.label).toBe('Agent');
    expect(agent.insights?.perspectives?.some((item) => item.id === 'plan')).toBe(true);
    expect(agent.insights?.perspectives?.some((item) => item.id === 'trust')).toBe(true);

    const live = analyze([
      {
        path: 'package.json',
        content: JSON.stringify({ name: 'live', dependencies: { 'socket.io': '^4.0.0' } }),
      },
      { path: 'src/sockets/room.ts', content: "import { Server } from 'socket.io';\n" },
      { path: 'src/server.ts', content: 'export const server = 1;\n' },
    ]);
    expect(live.insights?.profile?.kind).toBe('realtime');

    const operator = analyze([
      { path: 'PROJECT', content: 'domain: example.com\n' },
      { path: 'config/crd/bases/apps.yaml', content: 'kind: CustomResourceDefinition\n' },
      { path: 'controllers/app_reconciler.go', content: 'package controllers\n' },
    ]);
    expect(operator.insights?.profile?.kind).toBe('operator');

    const search = analyze([
      {
        path: 'package.json',
        content: JSON.stringify({ name: 'find', dependencies: { meilisearch: '^0.3.0' } }),
      },
      { path: 'src/indexers/docs.ts', content: "import { MeiliSearch } from 'meilisearch';\n" },
      { path: 'src/query.ts', content: 'export const query = () => [];\n' },
    ]);
    expect(search.insights?.profile?.kind).toBe('search');

    const docsOnly = analyze([
      { path: 'docs/agents/readme.md', content: '# Agents\n' },
      { path: 'docs/agents/sprint.md', content: '# Sprint\n' },
      { path: 'src/pages/index.astro', content: '<h1>Home</h1>\n' },
      { path: 'astro.config.mjs', content: 'export default {};\n' },
    ]);
    expect(docsOnly.insights?.profile?.facets ?? []).not.toContain('agent');
    expect(docsOnly.insights?.profile?.kind).not.toBe('bot');
  });

  it('builds trust, observe, cost, and unknown views from imports and unread files', () => {
    const manifest = analyze([
      {
        path: 'src/api/pay.ts',
        content:
          "import Stripe from 'stripe';\nimport axios from 'axios';\nexport const pay = () => null;\n",
      },
      { path: 'src/logger.ts', content: 'export const log = console.log;\n' },
      { path: 'src/secret-store.ts', content: 'export const token = process.env.TOKEN;\n' },
      { path: 'assets/logo.bin', content: null },
      { path: 'README.md', content: '# pay\n' },
    ]);
    const ids = manifest.insights?.perspectives?.map((item) => item.id) ?? [];
    expect(ids).toEqual(expect.arrayContaining(['plan', 'trust', 'observe', 'cost', 'unknown']));
    const trust = manifest.insights?.perspectives?.find((item) => item.id === 'trust');
    expect(trust?.nodes.some((node) => node.id === 'network' || node.id === 'input')).toBe(true);
    const unknown = manifest.insights?.perspectives?.find((item) => item.id === 'unknown');
    expect(unknown?.nodes.some((node) => node.id === 'unread')).toBe(true);
    expect(ids).toEqual(
      expect.arrayContaining(['actors', 'environments', 'dependencies', 'questions']),
    );
  });

  it('reads notebooks, a design system, an SDK, and a GitHub Action as their own kinds', () => {
    const notebook = analyze([
      { path: 'notebooks/explore.ipynb', content: '{}' },
      { path: 'notebooks/model.ipynb', content: '{}' },
      { path: 'data/train.csv', content: 'x,y\n1,2\n' },
    ]);
    expect(notebook.insights?.profile?.kind).toBe('notebook');
    expect(notebook.insights?.perspectives?.find((item) => item.id === 'shape')?.label).toBe(
      'Notebooks',
    );

    const system = analyze([
      { path: 'packages/tokens/src/color.css', content: ':root { --bg: #000; }\n' },
      {
        path: 'packages/components/src/Button.tsx',
        content: 'export const Button = () => null;\n',
      },
      { path: 'packages/components/src/Button.stories.tsx', content: 'export default {};\n' },
      { path: 'README.md', content: '# system\n' },
    ]);
    expect(system.insights?.profile?.kind).toBe('design-system');
    expect(system.insights?.perspectives?.find((item) => item.id === 'surface')?.label).toBe(
      'Components',
    );

    const sdk = analyze([
      { path: 'openapi.yaml', content: 'openapi: 3.0.0\n' },
      { path: 'src/index.ts', content: 'export const client = 1;\n' },
      { path: 'src/client/http.ts', content: 'export const get = () => null;\n' },
      { path: 'examples/basic.ts', content: 'export const run = 1;\n' },
    ]);
    expect(sdk.insights?.profile?.kind).toBe('sdk');

    const action = analyze([
      {
        path: 'action.yml',
        content: 'name: hello\nruns:\n  using: node20\n  main: dist/index.js\n',
      },
      { path: 'src/index.ts', content: 'export const run = () => null;\n' },
      { path: 'dist/index.js', content: 'console.log(1)\n' },
    ]);
    expect(action.insights?.profile?.kind).toBe('action');
    expect(action.insights?.perspectives?.some((item) => item.id === 'actors')).toBe(true);
    expect(action.insights?.perspectives?.some((item) => item.id === 'questions')).toBe(true);
  });

  it('reads PCB, Nix, proxy, and home automation trees as their own kinds', () => {
    const pcb = analyze([
      { path: 'board.kicad_pro', content: '(kicad_pcb)' },
      { path: 'board.kicad_pcb', content: '(kicad_pcb)' },
      { path: 'board.kicad_sch', content: '(kicad_sch)' },
    ]);
    expect(pcb.insights?.profile?.kind).toBe('pcb');

    const nix = analyze([
      { path: 'flake.nix', content: '{ outputs = _: {}; }\n' },
      { path: 'modules/dev.nix', content: '{ }\n' },
      { path: 'flake.lock', content: '{}\n' },
    ]);
    expect(nix.insights?.profile?.kind).toBe('nix');

    const proxy = analyze([
      { path: 'nginx.conf', content: 'server { listen 80; }\n' },
      { path: 'README.md', content: '# proxy\n' },
    ]);
    expect(proxy.insights?.profile?.kind).toBe('proxy');

    const home = analyze([
      { path: 'configuration.yaml', content: 'homeassistant:\n' },
      { path: 'automations.yaml', content: '- alias: lights\n' },
      { path: 'custom_components/hello/__init__.py', content: 'DOMAIN = "hello"\n' },
    ]);
    expect(home.insights?.profile?.kind).toBe('home');
  });

  it('builds handoff, generated, lifecycle, permission, lineage, recovery, and hot-path views', () => {
    const manifest = analyze([
      {
        path: 'src/api/users.ts',
        content: "import { save } from '../store/users';\nexport const list = () => save();\n",
      },
      { path: 'src/store/users.py', content: 'def save():\n    return 1\n' },
      { path: 'src/generated/client.ts', content: 'export const client = 1;\n' },
      { path: 'src/auth/login.ts', content: 'export const login = () => true;\n' },
      { path: 'migrations/001_init.sql', content: 'create table users(id int);\n' },
      { path: 'src/jobs/sync.ts', content: 'export const sync = () => null;\n' },
      { path: 'README.md', content: '# users\n' },
    ]);
    const ids = manifest.insights?.perspectives?.map((item) => item.id) ?? [];
    expect(ids).toEqual(
      expect.arrayContaining([
        'handoffs',
        'generated',
        'lifecycle',
        'permissions',
        'lineage',
        'recovery',
        'hotpath',
        'secrets',
        'ownership',
        'supply',
        'examples',
      ]),
    );
    expect(manifest.insights?.profile?.capabilities).toEqual(
      expect.arrayContaining(['polyglot', 'generated', 'auth', 'migrations']),
    );
    expect(
      manifest.insights?.perspectives?.find((item) => item.id === 'handoffs')?.nodes.length,
    ).toBeGreaterThan(1);
  });

  it('reads workflow, MCP, static site, payments, GIS, and mod trees as their own kinds', () => {
    const workflow = analyze([
      { path: 'dags/etl.py', content: 'from airflow import DAG\n' },
      { path: 'airflow.cfg', content: '[core]\n' },
    ]);
    expect(workflow.insights?.profile?.kind).toBe('workflow');

    const mcp = analyze([
      {
        path: 'package.json',
        content: JSON.stringify({
          name: 'helper',
          dependencies: { '@modelcontextprotocol/sdk': '^1.0.0' },
        }),
      },
      {
        path: 'src/tools/search.ts',
        content: "import { McpServer } from '@modelcontextprotocol/sdk';\n",
      },
      { path: 'src/server.ts', content: 'export const server = 1;\n' },
    ]);
    expect(mcp.insights?.profile?.kind).toBe('mcp');

    const site = analyze([
      { path: 'hugo.toml', content: 'title = "Site"\n' },
      { path: 'content/_index.md', content: '# Home\n' },
      { path: 'layouts/index.html', content: '<h1>Home</h1>\n' },
    ]);
    expect(site.insights?.profile?.kind).toBe('static-site');

    const payments = analyze([
      {
        path: 'package.json',
        content: JSON.stringify({ name: 'pay', dependencies: { stripe: '^14.0.0' } }),
      },
      { path: 'src/checkout.ts', content: "import Stripe from 'stripe';\n" },
      { path: 'src/webhooks/stripe.ts', content: 'export const hook = 1;\n' },
    ]);
    expect(payments.insights?.profile?.kind).toBe('payments');

    const gis = analyze([
      { path: 'layers/city.geojson', content: '{"type":"FeatureCollection","features":[]}' },
      { path: 'src/map.ts', content: "import mapbox from 'mapbox';\n" },
    ]);
    expect(gis.insights?.profile?.kind).toBe('gis');

    const mod = analyze([
      { path: 'fabric.mod.json', content: '{"id":"hello"}' },
      { path: 'src/main/java/Hello.java', content: 'class Hello {}\n' },
    ]);
    expect(mod.insights?.profile?.kind).toBe('mod');
  });

  it('reads microservices, ETL, and queue trees as their own kinds', () => {
    const services = analyze([
      { path: 'services/billing/package.json', content: '{"name":"billing"}' },
      { path: 'services/billing/src/api.ts', content: 'export const charge = () => null;\n' },
      { path: 'services/users/package.json', content: '{"name":"users"}' },
      { path: 'services/users/src/api.ts', content: 'export const list = () => [];\n' },
      { path: 'docker-compose.yml', content: 'services:\n  billing:\n  users:\n' },
    ]);
    expect(services.insights?.profile?.kind).toBe('microservices');
    expect(services.insights?.perspectives?.some((item) => item.id === 'ownership')).toBe(true);

    const etl = analyze([
      { path: 'extract/orders.py', content: 'def extract():\n    return []\n' },
      { path: 'transform/clean.py', content: 'def clean(rows):\n    return rows\n' },
      { path: 'load/warehouse.py', content: 'def load(rows):\n    return None\n' },
      { path: 'data/orders.csv', content: 'id,total\n1,2\n' },
    ]);
    expect(etl.insights?.profile?.kind).toBe('etl');
    expect(etl.insights?.perspectives?.some((item) => item.id === 'lineage')).toBe(true);

    const queue = analyze([
      {
        path: 'package.json',
        content: JSON.stringify({ name: 'jobs', dependencies: { bullmq: '^5.0.0' } }),
      },
      { path: 'src/producers/email.ts', content: "import { Queue } from 'bullmq';\n" },
      { path: 'src/consumers/email.ts', content: 'export const work = () => null;\n' },
    ]);
    expect(queue.insights?.profile?.kind).toBe('queue');
  });

  it('builds secrets, ownership, supply, and examples views', () => {
    const manifest = analyze([
      { path: '.env.example', content: 'TOKEN=\n' },
      { path: 'src/secret-store.ts', content: 'export const token = process.env.TOKEN;\n' },
      { path: 'CODEOWNERS', content: '* @team\n' },
      { path: 'pnpm-lock.yaml', content: 'lockfileVersion: 9\n' },
      { path: 'examples/basic.ts', content: 'export const run = 1;\n' },
      { path: 'src/index.ts', content: 'export const app = 1;\n' },
    ]);
    const ids = manifest.insights?.perspectives?.map((item) => item.id) ?? [];
    expect(ids).toEqual(expect.arrayContaining(['secrets', 'ownership', 'supply', 'examples']));
    expect(manifest.insights?.profile?.capabilities).toEqual(
      expect.arrayContaining(['secrets', 'examples']),
    );
    expect(
      manifest.insights?.perspectives
        ?.find((item) => item.id === 'examples')
        ?.nodes.some((node) => node.id === 'examples'),
    ).toBe(true);
  });

  it('reads retrieval, healthcare, language server, and GPU trees as their own kinds', () => {
    const rag = analyze([
      {
        path: 'package.json',
        content: JSON.stringify({ name: 'ask', dependencies: { chromadb: '^1.0.0' } }),
      },
      { path: 'src/retrieve.ts', content: "import { ChromaClient } from 'chromadb';\n" },
      { path: 'src/embed.ts', content: 'export const embed = () => [];\n' },
      { path: 'README.md', content: '# Ask\n' },
    ]);
    expect(rag.insights?.profile?.kind).toBe('rag');
    expect(rag.insights?.perspectives?.some((item) => item.id === 'purpose')).toBe(true);

    const care = analyze([
      { path: 'fhir/Patient.json', content: '{"resourceType":"Patient"}' },
      { path: 'src/intake.ts', content: 'export const intake = () => null;\n' },
      { path: 'src/chart.ts', content: 'export const chart = () => null;\n' },
    ]);
    expect(care.insights?.profile?.kind).toBe('healthcare');

    const lsp = analyze([
      { path: 'src/lsp/server.ts', content: 'export const server = 1;\n' },
      { path: 'src/lsp/handlers.ts', content: 'export const hover = 1;\n' },
      { path: 'package.json', content: '{"name":"lang"}' },
    ]);
    expect(lsp.insights?.profile?.kind).toBe('lsp');

    const gpu = analyze([
      { path: 'src/kernel.cu', content: '__global__ void add() {}\n' },
      { path: 'src/launch.cu', content: 'int main() { return 0; }\n' },
      { path: 'README.md', content: '# kernels\n' },
    ]);
    expect(gpu.insights?.profile?.kind).toBe('gpu');
  });

  it('builds purpose, change, layering, quality, and tension views for any project', () => {
    const manifest = analyze([
      { path: 'README.md', content: '# Tool\nA small command.\n' },
      { path: 'src/index.ts', content: "import { run } from './run';\nexport const main = run;\n" },
      { path: 'src/run.ts', content: 'export const run = () => 1;\n' },
      { path: 'src/run.test.ts', content: "import { run } from './run';\nrun();\n" },
      { path: 'tsconfig.json', content: '{}\n' },
      { path: '.github/workflows/ci.yml', content: 'name: ci\n' },
    ]);
    const ids = manifest.insights?.perspectives?.map((item) => item.id) ?? [];
    expect(ids).toEqual(
      expect.arrayContaining(['purpose', 'change', 'layering', 'quality', 'tension']),
    );
    expect(manifest.insights?.profile?.capabilities).toEqual(expect.arrayContaining(['quality']));
    expect(
      manifest.insights?.perspectives?.find((item) => item.id === 'purpose')?.nodes.length,
    ).toBeGreaterThan(0);
    expect(recommendedPerspectives(manifest.insights!.profile!)).toEqual(
      expect.arrayContaining(['purpose', 'start', 'outcome', 'layering', 'change', 'interfaces']),
    );
  });

  it('builds outcome, interfaces, assumptions, and decisions for different project kinds', () => {
    const api = analyze([
      { path: 'pyproject.toml', content: '[project]\nname = "svc"\ndependencies = ["fastapi"]\n' },
      {
        path: 'app.py',
        content: 'from fastapi import FastAPI\napp = FastAPI()\n',
      },
      { path: '.env.example', content: 'TOKEN=\n' },
      { path: 'src/secret.py', content: 'TOKEN = ""\n' },
      { path: 'README.md', content: '# Service\n' },
    ]);
    expect(api.insights?.perspectives?.find((item) => item.id === 'outcome')?.label).toBe(
      'Outcome',
    );
    expect(api.insights?.perspectives?.find((item) => item.id === 'outcome')?.summary).toMatch(
      /response/i,
    );
    expect(api.insights?.perspectives?.some((item) => item.id === 'interfaces')).toBe(true);
    expect(api.insights?.perspectives?.some((item) => item.id === 'assumptions')).toBe(true);
    expect(api.insights?.perspectives?.some((item) => item.id === 'decisions')).toBe(true);

    const flutter = analyze([
      { path: 'pubspec.yaml', content: 'name: app\ndependencies:\n  flutter:\n    sdk: flutter\n' },
      { path: 'lib/main.dart', content: 'void main() {}\n' },
      { path: 'lib/screens/home.dart', content: 'class Home {}\n' },
    ]);
    expect(flutter.insights?.profile?.kind).toBe('mobile');
    expect(flutter.insights?.perspectives?.find((item) => item.id === 'outcome')?.label).toBe(
      'Outcome',
    );
    expect(flutter.insights?.perspectives?.find((item) => item.id === 'outcome')?.summary).toMatch(
      /screen/i,
    );

    const php = analyze([
      { path: 'composer.json', content: '{"require":{"laravel/framework":"^11.0"}}' },
      { path: 'artisan', content: '#!/usr/bin/env php\n' },
      { path: 'routes/web.php', content: '<?php\n' },
      {
        path: 'app/Http/Controllers/HomeController.php',
        content: '<?php\nclass HomeController {}\n',
      },
    ]);
    expect(php.insights?.profile?.kind).toBe('laravel');
    expect(php.insights?.perspectives?.some((item) => item.id === 'interfaces')).toBe(true);
    expect(php.insights?.perspectives?.some((item) => item.id === 'decisions')).toBe(true);
  });

  it('builds topology, invariants, workshop, and feedback for any project', () => {
    const manifest = analyze([
      { path: 'README.md', content: '# Shop\n' },
      { path: 'package.json', content: '{"name":"shop","scripts":{"dev":"vite"}}' },
      {
        path: 'src/index.ts',
        content: "import { cart } from './cart';\nexport const main = cart;\n",
      },
      { path: 'src/cart.ts', content: 'export const cart = () => 1;\n' },
      { path: 'src/schema.ts', content: 'export const schema = {};\n' },
      {
        path: 'src/validate.ts',
        content: "import { schema } from './schema';\nexport const ok = schema;\n",
      },
      { path: 'src/loading.tsx', content: 'export const Loading = () => null;\n' },
      { path: 'locales/en.json', content: '{"hello":"Hello"}' },
      { path: 'LICENSE', content: 'MIT\n' },
      { path: 'docker-compose.yml', content: 'services: {}\n' },
    ]);
    const ids = manifest.insights?.perspectives?.map((item) => item.id) ?? [];
    expect(ids).toEqual(
      expect.arrayContaining([
        'topology',
        'invariants',
        'performance',
        'evolution',
        'workshop',
        'locale',
        'compliance',
        'feedback',
      ]),
    );
    expect(
      manifest.insights?.perspectives?.find((item) => item.id === 'workshop')?.nodes.length,
    ).toBeGreaterThan(0);
  });

  it('reads Unity, Helm, marketplace, and interpreter trees as their own kinds', () => {
    const unity = analyze([
      { path: 'ProjectSettings/ProjectVersion.txt', content: 'm_EditorVersion: 2022.3\n' },
      { path: 'Assets/Scenes/Main.unity', content: '%YAML 1.1\n' },
      { path: 'Assets/Scripts/Player.cs', content: 'class Player {}\n' },
    ]);
    expect(unity.insights?.profile?.kind).toBe('unity');

    const helm = analyze([
      { path: 'Chart.yaml', content: 'name: api\nversion: 0.1.0\n' },
      { path: 'values.yaml', content: 'replicaCount: 1\n' },
      { path: 'templates/deploy.yaml', content: 'kind: Deployment\n' },
    ]);
    expect(helm.insights?.profile?.kind).toBe('helm');

    const market = analyze([
      {
        path: 'src/listings/page.tsx',
        content: 'export default function Page() { return null }\n',
      },
      {
        path: 'src/sellers/page.tsx',
        content: 'export default function Sellers() { return null }\n',
      },
      { path: 'app/api/listings/route.ts', content: 'export function GET() { return null }\n' },
      { path: 'package.json', content: '{"name":"market"}' },
    ]);
    expect(market.insights?.profile?.kind).toBe('marketplace');

    const vm = analyze([
      { path: 'src/interpreter/eval.ts', content: 'export const evalOp = 1;\n' },
      { path: 'src/interpreter/parse.ts', content: 'export const parse = 1;\n' },
      { path: 'src/vm/opcode.ts', content: 'export const ADD = 1;\n' },
      { path: 'README.md', content: '# vm\n' },
    ]);
    expect(vm.insights?.profile?.kind).toBe('interpreter');
  });

  it('asks planner questions and builds the newer universal views', () => {
    const manifest = analyze([
      { path: 'README.md', content: '# Shop\nA checkout for a small store.\n' },
      {
        path: 'package.json',
        content: '{"name":"shop","scripts":{"dev":"vite","test":"vitest"}}',
      },
      { path: '.env.example', content: 'STRIPE_KEY=\n' },
      {
        path: 'src/checkout.ts',
        content: "import Stripe from 'stripe';\nexport const pay = () => Stripe;\n",
      },
      { path: 'src/price.ts', content: 'export const price = 12;\n' },
      { path: 'src/jobs/cron.ts', content: 'export const nightly = () => 1;\n' },
      { path: 'CHANGELOG.md', content: '# Changes\n' },
      { path: 'src/index.ts', content: "import { pay } from './checkout';\npay();\n" },
    ]);
    const ids = manifest.insights?.perspectives?.map((item) => item.id) ?? [];
    expect(ids).toEqual(
      expect.arrayContaining([
        'promise',
        'firstrun',
        'integrations',
        'release',
        'schedule',
        'money',
      ]),
    );
    const questions = plannerQuestions(
      manifest.insights!.profile!,
      manifest.insights!.perspectives!,
      manifest.files,
    );
    expect(questions.length).toBeGreaterThanOrEqual(4);
    expect(questions[0]?.question).toMatch(/what is this project/i);
    expect(questions.some((item) => item.perspective === 'firstrun')).toBe(true);
    expect(recommendedPerspectives(manifest.insights!.profile!).length).toBeLessThanOrEqual(16);
  });

  it('reads Rails, Django, and Kubernetes trees as their own kinds', () => {
    const rails = analyze([
      { path: 'Gemfile', content: "gem 'rails'\n" },
      { path: 'config/routes.rb', content: 'Rails.application.routes.draw {}\n' },
      { path: 'app/controllers/home_controller.rb', content: 'class HomeController; end\n' },
    ]);
    expect(rails.insights?.profile?.kind).toBe('rails');

    const django = analyze([
      { path: 'manage.py', content: '#!/usr/bin/env python\n' },
      { path: 'mysite/settings.py', content: 'DEBUG = True\n' },
      { path: 'mysite/urls.py', content: 'urlpatterns = []\n' },
    ]);
    expect(django.insights?.profile?.kind).toBe('django');

    const cluster = analyze([
      { path: 'kustomization.yaml', content: 'resources:\n  - deploy.yaml\n' },
      { path: 'deploy/deployment.yaml', content: 'kind: Deployment\n' },
      { path: 'deploy/service.yaml', content: 'kind: Service\n' },
    ]);
    expect(cluster.insights?.profile?.kind).toBe('kubernetes');
  });
});
