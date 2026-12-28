import type { Folder, Node, Root } from 'fumadocs-core/page-tree';

/**
 * The guide has more than sixty pages. In one list nobody sees what there is, so each task of `guideTasks` is a folder
 * that opens. A page keeps its address: only the list beside it changes. The folder of the open page opens by itself.
 */
function inTasks(folder: Folder): Folder {
  const children: Node[] = [];
  let task: Folder | undefined;
  for (const node of folder.children) {
    if (node.type === 'separator') {
      task = { $id: `${folder.$id ?? 'guide'}:${String(node.name)}`, type: 'folder', name: node.name, children: [] };
      children.push(task);
    } else if (task === undefined) children.push(node);
    else task.children.push(node);
  }
  return { ...folder, children, defaultOpen: true };
}

/** The list beside the docs: every section is open, and the guide is in its tasks. */
export function sidebarTree(tree: Root): Root {
  return {
    ...tree,
    children: tree.children.map((node) => {
      if (node.type !== 'folder') return node;
      return node.children.some((child) => child.type === 'separator') ? inTasks(node) : { ...node, defaultOpen: true };
    }),
  };
}
