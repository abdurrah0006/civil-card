export const axes = ['combat', 'intel', 'velocity', 'energy'];

const totalPower = product => axes.reduce((total, axis) => total + product.powerStats[axis], 0);
const sorters = {
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
  power: (a, b) => totalPower(b) - totalPower(a)
};
const editions = [
  { id: 'archive', name: 'Archive finish', surcharge: 0 },
  { id: 'prism', name: 'Prism seal', surcharge: 12 }
];

export function decorateProduct(product) {
  return { ...product, editions, power: Math.round(totalPower(product) / axes.length) };
}

export function filterProducts(products, query) {
  const filter = value => typeof value === 'string' ? value.split(',').map(part => part.trim().toLowerCase()) : [];
  const faction = filter(query.faction);
  const rarity = filter(query.rarity);
  const terms = (typeof query.search === 'string' ? query.search.slice(0, 120) : '').toLowerCase().trim().split(/\s+/);
  const matches = products.filter(product => {
    const searchable = [product.name, product.title, product.faction, product.rarity, product.cardSerial].join(' ').toLowerCase();
    return (!faction.length || faction.includes(product.faction.toLowerCase()))
      && (!rarity.length || rarity.includes(product.rarity.toLowerCase()))
      && terms.every(term => searchable.includes(term));
  });
  if (typeof query.sort === 'string' && Object.hasOwn(sorters, query.sort)) matches.sort(sorters[query.sort]);
  return matches;
}
