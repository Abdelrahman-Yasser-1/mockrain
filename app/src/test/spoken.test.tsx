import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { SetFieldDialog } from '../content/TableDialogs';
import { EnvironmentDefaults } from '../requests/EnvironmentDefaults';
import { FolderSettings } from '../requests/FolderSettings';
import { ExportMenu } from '../tabs/ExportMenu';
import { adminRoutes, makeApi, renderWithApi, reply } from './fakeApi';

const nothing = () => undefined;
const wrong = [{ name: 'not a header', value: '1' }];

describe('T17.K3 a message that comes after an action is spoken', () => {
  it('K3-AC-8: an export that failed', async () => {
    const admin = adminRoutes({ 'GET /openapi': () => reply({ detail: 'The backend stopped.' }, 500) });
    renderWithApi(<ExportMenu backend="/work/shop" name="shop" />, makeApi({ admin }));
    await userEvent.click(screen.getByRole('button', { name: 'Export' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'OpenAPI document' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The backend stopped.');
  });

  it('K3-AC-8: a value that does not fit the field of many records', async () => {
    renderWithApi(<SetFieldDialog fields={[{ name: 'price', type: 'number' }]} count={2} busy={false} error={null} onClose={nothing} onApply={nothing} />, makeApi());
    await userEvent.type(screen.getByRole('textbox', { name: 'Value' }), 'cheap');
    await userEvent.click(screen.getByRole('button', { name: 'Set price on 2 records' }));
    expect(screen.getByRole('alert')).not.toBeEmptyDOMElement();
  });

  it('K3-AC-8: a header of a folder or an environment that cannot be sent', () => {
    const save = () => Promise.reject(new Error('Not in this test'));
    renderWithApi(<FolderSettings settings={{ path: 'orders', variables: [], headers: wrong }} canWrite onSave={save} />, makeApi());
    renderWithApi(<EnvironmentDefaults environment={{ name: 'Staging', variables: [], headers: wrong }} canWrite save={save} />, makeApi());
    expect(screen.getAllByRole('status').filter((message) => /header/i.test(message.textContent))).toHaveLength(2);
  });
});
