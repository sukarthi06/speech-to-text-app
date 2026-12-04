export interface AudioAccess {
  status: 'Available' | 'NotReady' | 'Deleted';
  expiresInSeconds: number | null;
}