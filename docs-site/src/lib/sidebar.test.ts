import type { Node, Root } from 'fumadocs-core/page-tree';
import { describe, expect, it } from 'vitest';

import { sidebarTree } from './sidebar';

const page = (name: string): Node => ({ type: 'page', name, url: `/docs/${name}` });
const tree: Root = {
  name: 'Docs',
  children: [
    page('home'),
    { type: 'folder', name: 'App guide', index: { type: 'page', name: 'App guide', url: '/docs/guide' }, children: [page('about'), { type: 'separator', name: 'Start' }, page('install'), page('workspace'), { type: 'separator', name: 'Reference' }, page('cli')] },
    { type: 'folder', name: 'Package', children: [page('api')] },
  ],
};
const outline = (nodes: readonly Node[]): unknown[] => nodes.map((node) => (node.type === 'folder' ? [node.name, node.defaultOpen === true, outline(node.children)] : node.name));

describe('the list beside the docs', () => {
  it('has a folder for each task of the guide, and opens the sections', () => {
    expect(outline(sidebarTree(tree).children)).toEqual([
      'home',
      ['App guide', true, ['about', ['Start', false, ['install', 'workspace']], ['Reference', false, ['cli']]]],
      ['Package', true, ['api']],
    ]);
  });
  it('gives each folder an id of its own, and leaves the tree it got as it was', () => {
    const before = structuredClone(tree);
    const guide = sidebarTree(tree).children[1];
    const ids = guide?.type === 'folder' ? guide.children.flatMap((node) => (node.type === 'folder' ? [node.$id] : [])) : [];
    expect(new Set(ids).size).toBe(2);
    expect(tree).toEqual(before);
  });
});
