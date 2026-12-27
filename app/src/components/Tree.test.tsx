import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Tree, type TreeFolder } from './Tree';

const folders: readonly TreeFolder[] = [
  { id: 'products', name: 'Products', items: [{ id: 'list', name: 'GET /products', typed: '/products', content: 'list' }, { id: 'one', name: 'GET /products/:id', typed: '/products/:id', content: 'one' }] },
  { id: 'orders', name: 'Orders', items: [{ id: 'orders', name: 'POST /orders', typed: '/orders', content: 'orders' }] },
];
const opened = vi.fn();
const asked = vi.fn();
beforeEach(() => {
  opened.mockClear();
  asked.mockClear();
});
function Harness({ start = [], selected = null, shown = folders }: Readonly<{ start?: string[]; selected?: string | null; shown?: readonly TreeFolder[] }>) {
  const [folded, setFolded] = useState<readonly string[]>(start);
  return (
    <Tree
      label="Routes"
      folders={shown}
      folded={folded}
      selected={selected}
      countLabel={(count) => `${String(count)} routes`}
      onFold={(id, fold) => {
        setFolded((previous) => (fold ? [...previous, id] : previous.filter((item) => item !== id)));
      }}
      onOpen={opened}
      onMenu={asked}
    />
  );
}
const row = (name: string) => screen.getByRole('treeitem', { name });
const names = () => screen.getAllByRole('treeitem').map((item) => item.getAttribute('aria-label'));

describe('Tree', () => {
  it('is a tree with its levels, its places and what is folded', () => {
    render(<Harness start={['orders']} selected="one" />);
    expect(screen.getByRole('tree', { name: 'Routes' })).toBeInTheDocument();
    expect(names()).toEqual(['Products, 2 routes', 'GET /products', 'GET /products/:id', 'Orders, 1 routes']);
    expect(row('Products, 2 routes')).toHaveAttribute('aria-expanded', 'true');
    expect(row('Orders, 1 routes')).toHaveAttribute('aria-expanded', 'false');
    expect(row('Orders, 1 routes')).toHaveAttribute('aria-posinset', '2');
    const one = row('GET /products/:id');
    expect(one).toHaveAttribute('aria-level', '2');
    expect(one).toHaveAttribute('aria-posinset', '2');
    expect(one).toHaveAttribute('aria-setsize', '2');
    expect(one).toHaveAttribute('aria-selected', 'true');
    expect(one).toHaveAttribute('tabindex', '0');
    expect(screen.getAllByRole('treeitem').filter((item) => item.tabIndex === 0)).toHaveLength(1);
  });

  it('moves with the arrows, Home and End without opening anything', async () => {
    render(<Harness />);
    row('Products, 2 routes').focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(row('GET /products')).toHaveFocus();
    await userEvent.keyboard('{End}');
    expect(row('POST /orders')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(row('GET /products/:id')).toHaveFocus();
    await userEvent.keyboard('{Home}');
    expect(row('Products, 2 routes')).toHaveFocus();
    expect(opened).not.toHaveBeenCalled();
  });

  it('folds and unfolds with left and right, and goes between a row and its folder', async () => {
    render(<Harness />);
    row('GET /products/:id').focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(row('Products, 2 routes')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(names()).toEqual(['Products, 2 routes', 'Orders, 1 routes', 'POST /orders']);
    await userEvent.keyboard('{ArrowRight}');
    expect(names()).toHaveLength(5);
    expect(row('Products, 2 routes')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(row('GET /products')).toHaveFocus();
  });

  it('finds a row by what is typed, with or without its slash, and goes on to the next match', async () => {
    render(<Harness />);
    row('Products, 2 routes').focus();
    await userEvent.keyboard('/o');
    expect(row('POST /orders')).toHaveFocus();
    await new Promise((resolve) => setTimeout(resolve, 750));
    await userEvent.keyboard('p');
    expect(row('Products, 2 routes')).toHaveFocus();
    await userEvent.keyboard('p');
    expect(row('GET /products')).toHaveFocus();
  });

  it('Enter opens and asks for the focus, Space and a click open and stay', async () => {
    render(<Harness />);
    row('GET /products').focus();
    await userEvent.keyboard('{Enter}');
    expect(opened).toHaveBeenLastCalledWith('list', true);
    await userEvent.keyboard(' ');
    expect(opened).toHaveBeenLastCalledWith('list', false);
    await userEvent.click(row('POST /orders'));
    expect(opened).toHaveBeenLastCalledWith('orders', false);
    expect(row('POST /orders')).toHaveFocus();
    row('Orders, 1 routes').focus();
    await userEvent.keyboard('{Enter}');
    expect(row('Orders, 1 routes')).toHaveAttribute('aria-expanded', 'false');
  });

  it('asks for a menu with the right button, Shift+F10 and the menu key', () => {
    render(<Harness />);
    const item = row('GET /products');
    fireEvent.contextMenu(item, { clientX: 7, clientY: 9 });
    expect(asked).toHaveBeenLastCalledWith('list', { x: 7, y: 9 }, item);
    fireEvent.keyDown(item, { key: 'F10', shiftKey: true });
    fireEvent.keyDown(item, { key: 'ContextMenu' });
    expect(asked).toHaveBeenCalledTimes(3);
  });

  it('keeps one row in the tab order when the row that had it goes away', () => {
    const { rerender } = render(<Harness />);
    row('POST /orders').focus();
    rerender(<Harness shown={folders.slice(0, 1)} />);
    expect(screen.getAllByRole('treeitem').filter((item) => item.tabIndex === 0)).toHaveLength(1);
  });
});

const nested: readonly TreeFolder[] = [
  {
    id: 'Shop',
    name: 'Shop',
    folders: [{ id: 'Shop/Admin', name: 'Admin', folders: [], items: [{ id: 'ban', name: 'POST Ban', typed: 'Ban', content: 'ban' }] }],
    items: [{ id: 'cart', name: 'GET Cart', typed: 'Cart', content: 'cart' }],
  },
  { id: 'Empty', name: 'Empty', folders: [], items: [] },
];
const openedFolder = vi.fn();
const askedFolder = vi.fn();
const dropped = vi.fn();
function Nested({ start = [], selectedFolder = null, drops = true }: Readonly<{ start?: string[]; selectedFolder?: string | null; drops?: boolean }>) {
  const [folded, setFolded] = useState<readonly string[]>(start);
  return (
    <Tree
      label="Saved requests"
      folders={nested}
      folded={folded}
      selected={null}
      selectedFolder={selectedFolder}
      countLabel={(count) => `${String(count)} requests`}
      onFold={(id, fold) => {
        setFolded((previous) => (fold ? [...previous, id] : previous.filter((item) => item !== id)));
      }}
      onOpen={opened}
      onOpenFolder={openedFolder}
      onFolderMenu={askedFolder}
      {...(drops ? { onDrop: dropped } : {})}
    />
  );
}
const dataTransfer = () => {
  const held = new Map<string, string>();
  return {
    effectAllowed: '',
    dropEffect: '',
    get types() {
      return [...held.keys()];
    },
    setData: (type: string, value: string) => {
      held.set(type, value);
    },
    getData: (type: string) => held.get(type) ?? '',
  };
};

describe('Tree with folders in folders', () => {
  beforeEach(() => {
    openedFolder.mockClear();
    askedFolder.mockClear();
    dropped.mockClear();
  });

  it('says the level and the place of a folder in a folder, and counts all that is in it', () => {
    render(<Nested selectedFolder="Shop/Admin" />);
    expect(names()).toEqual(['Shop, 2 requests', 'Admin, 1 requests', 'POST Ban', 'GET Cart', 'Empty, 0 requests']);
    expect(row('Admin, 1 requests')).toHaveAttribute('aria-level', '2');
    expect(row('POST Ban')).toHaveAttribute('aria-level', '3');
    expect(row('GET Cart')).toHaveAttribute('aria-level', '2');
    expect(row('GET Cart')).toHaveAttribute('aria-posinset', '2');
    expect(row('GET Cart')).toHaveAttribute('aria-setsize', '2');
    expect(row('Admin, 1 requests')).toHaveAttribute('aria-selected', 'true');
    expect(row('Admin, 1 requests')).toHaveAttribute('tabindex', '0');
  });

  it('opens a folder with a press, and folds it with its arrow and with the keys', async () => {
    render(<Nested />);
    await userEvent.click(row('Shop, 2 requests'));
    expect(openedFolder).toHaveBeenLastCalledWith('Shop', false);
    expect(row('Shop, 2 requests')).toHaveAttribute('aria-expanded', 'true');
    const arrow = row('Shop, 2 requests').querySelector('.md-tree-chevron');
    if (arrow === null) throw new Error('no arrow');
    await userEvent.click(arrow);
    expect(openedFolder).toHaveBeenCalledTimes(1);
    expect(names()).toEqual(['Shop, 2 requests', 'Empty, 0 requests']);
    await userEvent.keyboard('{ArrowRight}');
    expect(names()).toHaveLength(5);
    await userEvent.keyboard('{Enter}');
    expect(openedFolder).toHaveBeenLastCalledWith('Shop', true);
  });

  it('goes from an item to its folder, and from a folder that is folded to the one around it', async () => {
    render(<Nested />);
    row('POST Ban').focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(row('Admin, 1 requests')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(row('Shop, 2 requests')).toHaveFocus();
  });

  it('asks for the menu of a folder', () => {
    render(<Nested />);
    const folder = row('Admin, 1 requests');
    fireEvent.contextMenu(folder, { clientX: 3, clientY: 4 });
    expect(askedFolder).toHaveBeenLastCalledWith('Shop/Admin', { x: 3, y: 4 }, folder);
    fireEvent.keyDown(folder, { key: 'F10', shiftKey: true });
    expect(askedFolder).toHaveBeenCalledTimes(2);
  });

  it('takes an item that is dropped on a folder, and nothing else', () => {
    render(<Nested />);
    const held = dataTransfer();
    fireEvent.dragStart(row('GET Cart'), { dataTransfer: held });
    fireEvent.dragOver(row('Empty, 0 requests'), { dataTransfer: held });
    expect(row('Empty, 0 requests')).toHaveAttribute('data-dropping', 'true');
    fireEvent.drop(row('Empty, 0 requests'), { dataTransfer: held });
    expect(dropped).toHaveBeenCalledWith('cart', 'Empty');
    expect(row('Empty, 0 requests')).not.toHaveAttribute('data-dropping');
    fireEvent.drop(row('Empty, 0 requests'), { dataTransfer: dataTransfer() });
    expect(dropped).toHaveBeenCalledTimes(1);
  });

  it('has nothing to drag when nothing can be dropped', () => {
    render(<Nested drops={false} />);
    expect(row('GET Cart')).not.toHaveAttribute('draggable', 'true');
  });
});
