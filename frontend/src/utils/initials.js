export function initialsOf(name) {
  return (name || 'U').trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('');
}
