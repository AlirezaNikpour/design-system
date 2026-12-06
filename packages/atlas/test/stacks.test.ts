import { describe, expect, it } from 'vitest';
import { analyzeProject, isIgnoredPath, type AtlasInputFile } from '../src/index.ts';

function manifestOf(files: AtlasInputFile[]) {
  return analyzeProject(files, { now: new Date('2026-01-01T00:00:00Z'), projectName: 'sample' });
}

function ids(files: AtlasInputFile[]) {
  return manifestOf(files).stack.map((item) => item.id);
}

describe('universal stacks', () => {
  it('describes a repository that mixes frameworks without picking only one', () => {
    const result = manifestOf([
      {
        path: 'pubspec.yaml',
        content: 'name: app\ndependencies:\n  flutter:\n    sdk: flutter\n',
      },
      { path: 'lib/main.dart', content: 'void main() {}\n' },
      {
        path: 'composer.json',
        content: '{"require":{"laravel/framework":"^11.0"}}',
      },
      { path: 'routes/web.php', content: '<?php\n' },
    ]);
    expect(result.story.summary).toMatch(/Flutter and Laravel/);
    expect(result.story.summary).not.toMatch(/Flutter project/);
  });

  it('ignores dependency and toolchain folders for other ecosystems', () => {
    expect(isIgnoredPath('vendor/laravel/framework/src/Application.php')).toBe(true);
    expect(isIgnoredPath('.dart_tool/package_config.json')).toBe(true);
    expect(isIgnoredPath('__pycache__/app.cpython-312.pyc')).toBe(true);
    expect(isIgnoredPath('composer.lock')).toBe(true);
    expect(isIgnoredPath('pubspec.lock')).toBe(true);
    expect(isIgnoredPath('app/Models/Project.php')).toBe(false);
    expect(isIgnoredPath('lib/main.dart')).toBe(false);
  });

  it('maps a Laravel project, its imports, and its deploy files', () => {
    const result = manifestOf([
      {
        path: 'composer.json',
        content: JSON.stringify({
          require: { php: '^8.3', 'laravel/framework': '^11.0' },
          autoload: { 'psr-4': { 'App\\': 'app/' } },
          scripts: { test: 'phpunit' },
        }),
      },
      { path: 'composer.lock', content: '{}' },
      { path: 'vendor/laravel/framework/src/Application.php', content: '<?php' },
      {
        path: 'routes/web.php',
        content: '<?php\nuse App\\Http\\Controllers\\HomeController;\n',
      },
      {
        path: 'app/Http/Controllers/HomeController.php',
        content:
          '<?php\nnamespace App\\Http\\Controllers;\nuse App\\Models\\Project;\nclass HomeController {}\n',
      },
      {
        path: 'app/Models/Project.php',
        content: '<?php\nnamespace App\\Models;\nclass Project {}\n',
      },
      { path: 'resources/views/home.blade.php', content: '<h1>Home</h1>\n' },
      {
        path: 'database/migrations/2020_01_01_000000_create_projects.php',
        content: '<?php\nreturn new class {};\n',
      },
      { path: 'tests/Feature/HomeTest.php', content: '<?php\nclass HomeTest {}\n' },
      { path: 'Dockerfile', content: 'FROM php:8.3-cli\nEXPOSE 8080\n' },
      { path: 'fly.toml', content: 'app = "fieldnotes"\nprimary_region = "ams"\n' },
    ]);

    expect(ids([{ path: 'composer.json', content: '' }])).not.toContain('laravel');
    expect(result.stack.map((item) => item.id)).toEqual(
      expect.arrayContaining(['php', 'laravel', 'docker', 'fly']),
    );
    expect(result.files.find((file) => file.path === 'routes/web.php')?.role).toBe('route');
    expect(
      result.files.find((file) => file.path === 'app/Http/Controllers/HomeController.php')?.role,
    ).toBe('api');
    expect(result.files.find((file) => file.path === 'app/Models/Project.php')?.role).toBe(
      'schema',
    );
    expect(result.files.find((file) => file.path === 'resources/views/home.blade.php')?.role).toBe(
      'template',
    );
    expect(result.files.find((file) => file.path.includes('migrations'))?.role).toBe('data');
    expect(result.files.find((file) => file.path.endsWith('HomeTest.php'))?.role).toBe('test');
    expect(result.files.some((file) => file.path.startsWith('vendor/'))).toBe(false);
    expect(result.edges).toEqual(
      expect.arrayContaining([
        {
          from: 'routes/web.php',
          to: 'app/Http/Controllers/HomeController.php',
          kind: 'import',
        },
        {
          from: 'app/Http/Controllers/HomeController.php',
          to: 'app/Models/Project.php',
          kind: 'import',
        },
      ]),
    );
    expect(result.deployment?.targets.map((target) => target.id)).toEqual(['docker', 'fly']);
    expect(result.deployment?.targets[0]?.summary).toMatch(/php:8\.3-cli/);
    expect(result.deployment?.targets[1]?.summary).toMatch(/fieldnotes/);
    expect(result.deployment?.plan).toMatch(/Docker and Fly\.io/);
    expect(result.flow.stages.at(-1)?.label).toBe('Ship');
    expect(result.scripts.find((script) => script.name === 'test')?.runner).toBe('composer');
    expect(result.story.summary).toMatch(/Laravel project/);
    expect(result.story.editGuide.map((item) => item.task)).toContain('Change how this is hosted');
  });

  it('maps Flutter screens, widgets, and package imports', () => {
    const result = manifestOf([
      {
        path: 'pubspec.yaml',
        content:
          'name: fieldnotes\ndependencies:\n  flutter:\n    sdk: flutter\n  flutter_riverpod: ^2.0.0\n',
      },
      { path: '.dart_tool/package_config.json', content: '{}' },
      {
        path: 'lib/main.dart',
        content: "import 'package:fieldnotes/screens/home_screen.dart';\nvoid main() {}\n",
      },
      {
        path: 'lib/screens/home_screen.dart',
        content: "import 'package:fieldnotes/widgets/note_card.dart';\nclass HomeScreen {}\n",
      },
      { path: 'lib/widgets/note_card.dart', content: 'class NoteCard {}\n' },
      { path: 'test/widget_test.dart', content: 'void main() {}\n' },
    ]);

    expect(result.stack.map((item) => item.id)).toEqual(
      expect.arrayContaining(['dart', 'flutter', 'riverpod']),
    );
    expect(result.files.find((file) => file.path === 'lib/screens/home_screen.dart')?.role).toBe(
      'route',
    );
    expect(result.files.find((file) => file.path === 'lib/widgets/note_card.dart')?.role).toBe(
      'component',
    );
    expect(result.files.find((file) => file.path === 'test/widget_test.dart')?.role).toBe('test');
    expect(result.files.some((file) => file.path.startsWith('.dart_tool/'))).toBe(false);
    expect(result.edges).toEqual([
      { from: 'lib/main.dart', to: 'lib/screens/home_screen.dart', kind: 'import' },
      { from: 'lib/screens/home_screen.dart', to: 'lib/widgets/note_card.dart', kind: 'import' },
    ]);
    expect(result.story.summary).toMatch(/Flutter project with .+ screens?/);
    expect(result.story.editGuide.map((item) => item.task)).toContain('Add or rename a screen');
  });

  it('maps a Django service and a Go module import', () => {
    const django = manifestOf([
      { path: 'manage.py', content: '#!/usr/bin/env python\n' },
      { path: 'requirements.txt', content: 'Django>=5.0\ngunicorn\n' },
      { path: 'app/urls.py', content: 'urlpatterns = []\n' },
      { path: 'app/views.py', content: 'from app.models import Project\n' },
      { path: 'app/models.py', content: 'class Project: pass\n' },
      { path: 'app/templates/index.html', content: '<h1>Hi</h1>\n' },
      { path: 'Dockerfile', content: 'FROM python:3.12\n' },
    ]);
    expect(django.stack.map((item) => item.id)).toEqual(
      expect.arrayContaining(['python', 'django', 'docker']),
    );
    expect(django.files.find((file) => file.path === 'app/urls.py')?.role).toBe('route');
    expect(django.files.find((file) => file.path === 'app/views.py')?.role).toBe('api');
    expect(django.files.find((file) => file.path === 'app/models.py')?.role).toBe('schema');
    expect(django.files.find((file) => file.path === 'app/templates/index.html')?.role).toBe(
      'template',
    );
    expect(django.edges).toContainEqual({
      from: 'app/views.py',
      to: 'app/models.py',
      kind: 'import',
    });

    const go = manifestOf([
      {
        path: 'go.mod',
        content: 'module example.com/api\n\ngo 1.22\n\nrequire github.com/gin-gonic/gin v1.9.0\n',
      },
      {
        path: 'cmd/api/main.go',
        content: 'package main\nimport "example.com/api/internal/http"\nfunc main() {}\n',
      },
      { path: 'internal/http/server.go', content: 'package http\n' },
    ]);
    expect(go.stack.map((item) => item.id)).toEqual(expect.arrayContaining(['go', 'gin']));
    expect(go.files.find((file) => file.path === 'cmd/api/main.go')?.role).toBe('script');
    expect(go.edges).toContainEqual({
      from: 'cmd/api/main.go',
      to: 'internal/http/server.go',
      kind: 'import',
    });
  });

  it('maps Rails routes and a Vercel hosting card', () => {
    const rails = manifestOf([
      { path: 'Gemfile', content: "gem 'rails'\ngem 'rspec'\n" },
      { path: 'config/routes.rb', content: 'Rails.application.routes.draw do\nend\n' },
      { path: 'app/controllers/posts_controller.rb', content: 'class PostsController; end\n' },
      { path: 'app/models/post.rb', content: 'class Post; end\n' },
    ]);
    expect(rails.stack.map((item) => item.id)).toEqual(
      expect.arrayContaining(['ruby', 'rails', 'rspec']),
    );
    expect(rails.files.find((file) => file.path === 'config/routes.rb')?.role).toBe('route');
    expect(
      rails.files.find((file) => file.path === 'app/controllers/posts_controller.rb')?.role,
    ).toBe('api');
    expect(rails.files.find((file) => file.path === 'app/models/post.rb')?.role).toBe('schema');

    const hosted = manifestOf([
      {
        path: 'vercel.json',
        content: '{ "cleanUrls": true, "rewrites": [{ "source": "/a", "destination": "/b" }] }\n',
      },
      { path: 'index.html', content: '<h1>Hi</h1>\n' },
    ]);
    expect(hosted.deployment?.targets[0]).toMatchObject({ id: 'vercel', kind: 'host' });
    expect(hosted.deployment?.targets[0]?.summary).toMatch(/clean URLs/);
    expect(hosted.deployment?.targets[0]?.summary).toMatch(/1 rewrite/);
  });
});
