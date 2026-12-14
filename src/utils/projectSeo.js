export const slugifyProject = (value) =>
  String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const publishedProjectQuery = {
  $or: [
    { status: 'Published' },
    { status: { $exists: false } },
    { status: null },
    { status: '' },
  ],
};

export const isPublishedProject = (project) =>
  !project.status || project.status === 'Published';
