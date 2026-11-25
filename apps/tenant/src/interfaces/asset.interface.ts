/** The text fields of the register-an-asset form. Dates are yyyy-mm-dd; the cost is typed as text. */
export interface AssetFormValues {
  careHomeId: string;
  category: string;
  name: string;
  location: string;
  parentAssetId: string;
  manufacturer: string;
  modelName: string;
  serialNumber: string;
  purchaseDate: string;
  purchaseCost: string;
  supplierId: string;
  warrantyExpiry: string;
  condition: string;
  nextServiceDue: string;
  ownerId: string;
  notes: string;
}

export type AssetStatusMode = 'IN_REPAIR' | 'OUT_OF_SERVICE' | 'ACTIVE' | 'RETIRED' | 'DISPOSED';
