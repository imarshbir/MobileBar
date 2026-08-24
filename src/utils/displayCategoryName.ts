export function displayCategoryName(categoryOrSlug: any): string {
  // Accept either a slug string or an object with slug/name
  if (!categoryOrSlug) return '';
  const slug = typeof categoryOrSlug === 'string' ? categoryOrSlug : categoryOrSlug.slug;
  const name = typeof categoryOrSlug === 'string' ? undefined : categoryOrSlug.name;

  // Front-end only override: show 'Gadgets' instead of 'Gadget Skins'
  if (slug === 'gadget-skins') return 'Gadgets';
  if (typeof name === 'string' && name.toLowerCase().includes('gadget skin')) return 'Gadgets';

  return name ?? slug ?? '';
}