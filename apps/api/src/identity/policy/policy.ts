import { problem } from '../../common/problem';

/**
 * Central authorization policy — checks permission codes, never hard-codes role names
 * for business decisions (roles only grant permissions via role_permission).
 */
export type Principal = {
  id: string;
  roles: string[];
  permissions: Set<string>;
  status: string;
};

export type ResourceRef = {
  type: 'story' | 'chapter' | 'user' | 'job';
  id: string;
  ownerId?: string | null;
};

export class Policy {
  static can(principal: Principal | null | undefined, action: string, resource?: ResourceRef): boolean {
    if (!principal) {
      return (
        action === 'story.read_public' ||
        action === 'chapter.read_public' ||
        action === 'search.public' ||
        action === 'feature_flags.read'
      );
    }
    if (principal.status === 'locked' || principal.status === 'deleted') return false;
    if (!principal.permissions.has(action)) return false;

    if (
      (action === 'story.update' ||
        action === 'story.delete' ||
        action === 'chapter.draft.write' ||
        action === 'chapter.publish') &&
      resource
    ) {
      if (principal.permissions.has('admin.users.manage')) return true;
      if (
        principal.permissions.has('report.moderate') &&
        (action === 'story.update' || action === 'story.delete')
      ) {
        return true;
      }
      return !!resource.ownerId && resource.ownerId === principal.id;
    }

    if (action === 'job.read_own' && resource) {
      if (principal.permissions.has('admin.users.manage') || principal.permissions.has('report.moderate')) {
        return true;
      }
      return !!resource.ownerId && resource.ownerId === principal.id;
    }

    return true;
  }

  static assert(principal: Principal | null | undefined, action: string, resource?: ResourceRef) {
    if (!this.can(principal, action, resource)) {
      if (!principal) {
        throw problem(401, 'AUTH_REQUIRED', 'Unauthorized', 'Bạn cần đăng nhập để thực hiện thao tác này.');
      }
      throw problem(403, 'FORBIDDEN', 'Forbidden', 'Bạn không có quyền thực hiện thao tác này.');
    }
  }
}
