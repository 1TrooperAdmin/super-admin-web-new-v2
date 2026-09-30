export type ProductFamily = 'SOD' | 'IDENTITY' | 'SQLGURU';

export function classifyProductFamily(productCode: string | undefined): ProductFamily {
  if (productCode === 'SQLGURU') return 'SQLGURU';
  if (productCode === 'IDENTITY') return 'IDENTITY';
  return 'SOD'; // FUSION, MSD, NETSUITE, etc.
}

export function getProductFamilies(
  productIds: string[],
  productsById: Map<string, { productCode: string }>,
): Set<ProductFamily> {
  const families = new Set<ProductFamily>();
  (productIds ?? []).forEach((id) => {
    const product = productsById.get(id);
    families.add(classifyProductFamily(product?.productCode));
  });
  return families;
}