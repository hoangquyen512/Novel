import { isValidDisplayName } from '../src/identity/crypto.util';
import { Policy, Principal } from '../src/identity/policy/policy';

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('[TC-ACC-VAL-001] displayName rules', () => {
  it('accepts valid pen name', () => {
    assert.equal(isValidDisplayName('TacGia_01'), true);
  });
  it('rejects special chars', () => {
    assert.equal(isValidDisplayName('A@B'), false);
  });
});

describe('[TC-AUTHZ-STORY-UPDATE-OWNER] Policy ownership', () => {
  const author: Principal = {
    id: 'u1',
    roles: ['reader', 'author'],
    permissions: new Set(['story.update', 'story.delete', 'story.create']),
    status: 'active',
  };
  const admin: Principal = {
    id: 'a1',
    roles: ['admin'],
    permissions: new Set(['story.update', 'story.delete', 'admin.users.manage']),
    status: 'active',
  };
  const otherStory = { type: 'story' as const, id: 's1', ownerId: 'other' };
  const ownStory = { type: 'story' as const, id: 's1', ownerId: 'u1' };

  it('author cannot update others story', () => {
    assert.equal(Policy.can(author, 'story.update', otherStory), false);
  });
  it('author can update own story', () => {
    assert.equal(Policy.can(author, 'story.update', ownStory), true);
  });
  it('admin can update any story', () => {
    assert.equal(Policy.can(admin, 'story.update', otherStory), true);
  });
  it('guest can read public', () => {
    assert.equal(Policy.can(null, 'story.read_public'), true);
  });
  it('reader cannot manage users', () => {
    const reader: Principal = {
      id: 'r1',
      roles: ['reader'],
      permissions: new Set(['me.read']),
      status: 'active',
    };
    assert.equal(Policy.can(reader, 'admin.users.manage'), false);
  });
});
