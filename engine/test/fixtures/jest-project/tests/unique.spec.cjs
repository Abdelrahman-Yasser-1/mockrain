it('N2-AC-1: a taken username returns 409 and names body.username', async () => {
  const create = () => globalThis.api.post('/users/add', { username: 'duplicate' });
  expect((await create()).status).toBe(201);
  const response = await create();
  expect(response.status).toBe(409);
  expect(response.data.errors).toMatchObject([{ path: 'body.username' }]);
});
