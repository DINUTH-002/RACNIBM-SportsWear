export type SizeCode = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'XXXL';
export type PrintFinish = 'gold' | 'matte';
export type PickupMethod = 'Club Pickup' | 'Courier Delivery';
export type OrderStatus =
  | 'Confirmed'
  | 'In Production'
  | 'Ready for Pickup'
  | 'Delivered';

export interface SizeMeasurementSpec {
  chestIn: number;
  lengthIn: number;
  shoulderIn: number;
  sleeveIn: number;
}

export const SERVER_SIZE_SPECS: Record<SizeCode, SizeMeasurementSpec> = {
  XS: { chestIn: 17.0, lengthIn: 25.5, shoulderIn: 15.8, sleeveIn: 7.5 },
  S: { chestIn: 18.5, lengthIn: 26.5, shoulderIn: 17.0, sleeveIn: 8.0 },
  M: { chestIn: 20.0, lengthIn: 27.5, shoulderIn: 18.2, sleeveIn: 8.5 },
  L: { chestIn: 21.5, lengthIn: 28.5, shoulderIn: 19.4, sleeveIn: 9.0 },
  XL: { chestIn: 23.5, lengthIn: 29.5, shoulderIn: 20.6, sleeveIn: 9.5 },
  XXL: { chestIn: 25.5, lengthIn: 30.5, shoulderIn: 21.8, sleeveIn: 10.0 },
  XXXL: { chestIn: 27.5, lengthIn: 31.5, shoulderIn: 23.0, sleeveIn: 10.5 },
};

export interface ServerOrderRecord {
  orderCode: string;
  number: number;
  fullName: string;
  jerseyName: string;
  size: SizeCode;
  finish: PrintFinish;
  email: string;
  phone: string;
  pickupMethod: PickupMethod;
  notes: string;
  status: OrderStatus;
  reservedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServerPublicSlot {
  number: number;
  fullName: string;
  jerseyName: string;
  size: SizeCode;
  finish: PrintFinish;
  reservedAt: string;
}
