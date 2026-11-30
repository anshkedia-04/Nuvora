import { DocumentRole, IDocument } from '../models/Document';

export interface PopulatedUserSummary {
  _id: string;
  name: string;
  email: string;
  avatar: string;
}

export function extractIdString(ref: unknown): string {
  if (!ref) return '';
  if (typeof ref === 'string') return ref;
  if (typeof ref === 'object' && ref !== null && '_id' in ref) {
    return String((ref as { _id: unknown })._id);
  }
  return String(ref);
}

export function getUserRoleForDocument(doc: IDocument, userId: string): DocumentRole | null {
  if (extractIdString(doc.owner) === userId) {
    return 'owner';
  }

  const shareEntry = doc.sharedWith.find(
    (entry) => extractIdString(entry.userId) === userId
  );

  return shareEntry ? shareEntry.permission : null;
}

export function canUserEditContent(role: DocumentRole | null): boolean {
  return role === 'owner' || role === 'editor';
}

export function canUserManageDocument(role: DocumentRole | null): boolean {
  return role === 'owner';
}

export function formatDocumentResponse(doc: IDocument, currentUserId: string) {
  const role = getUserRoleForDocument(doc, currentUserId);
  const rawOwner = doc.owner as unknown as PopulatedUserSummary | string;
  const ownerObj =
    typeof rawOwner === 'object' && rawOwner !== null && 'email' in rawOwner
      ? {
          _id: String(rawOwner._id),
          name: rawOwner.name,
          email: rawOwner.email,
          avatar: rawOwner.avatar,
        }
      : { _id: extractIdString(doc.owner), name: 'Unknown', email: '', avatar: 'U' };

  const sharedWith = doc.sharedWith.map((entry) => {
    const rawUser = entry.userId as unknown as PopulatedUserSummary | string;
    const user =
      typeof rawUser === 'object' && rawUser !== null && 'email' in rawUser
        ? {
            _id: String(rawUser._id),
            name: rawUser.name,
            email: rawUser.email,
            avatar: rawUser.avatar,
          }
        : { _id: extractIdString(entry.userId), name: 'Unknown', email: '', avatar: 'U' };

    return {
      user,
      permission: entry.permission,
      sharedAt: entry.sharedAt,
    };
  });

  return {
    _id: doc._id.toString(),
    title: doc.title,
    content: doc.content,
    owner: ownerObj,
    sharedWith,
    role,
    version: doc.version ?? 1,
    isDeleted: Boolean(doc.isDeleted),
    deletedAt: doc.deletedAt ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}
