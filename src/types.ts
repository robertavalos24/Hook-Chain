export interface StudioExpense {
  id: string;
  date: string;
  description: string;
  category: string;
  vendor: string;
  amount: number;
  totalBill?: number;
  expensePercentage?: number;
  isRecurring?: boolean;
  recurringInterval?: 'monthly' | 'yearly' | 'one-time';
  receiptUrl?: string;
  notes?: string;
  taxDeductible?: boolean;
}

export interface StudioDonation {
  id: string;
  date: string;
  organization: string;
  donationType: 'Cash Mutual Aid' | 'In-Kind Handcrafted Bag' | 'Community Sponsorship';
  amount: number;
  fairMarketValue?: number;
  receiptAttached?: boolean;
  notes?: string;
  taxDeductible?: boolean;
}

export interface StudioOrder {
  id: string;
  recipeId?: string;
  recipeName?: string;
  status: 'Placed' | 'Crocheting' | 'Delayed' | 'Shipped' | 'Pickup' | 'Completed' | 'Paid & Complete' | 'Unpaid & Complete';
  customerName?: string;
  customerEmail?: string;
  customerContact?: string;
  shippingAddress?: string;
  yarnColorName?: string;
  notes?: string;
  customPrice?: number;
  totalAmount?: number;
  retailPrice?: number;
  source?: string;
  deliveryMethod?: 'shipping' | 'pickup';
  shippingFee?: number;
  receiptDispatched?: boolean;
  receiptDispatchedAt?: string;
  reviewRequestDispatched?: boolean;
  reviewRequestDispatchedAt?: string;
  reviewSent?: boolean;
  createdAt?: string;
  completedAt?: string;
}

export interface StudioBackupInfo {
  filename: string;
  createdAt: string;
  sizeBytes: number;
  ordersCount?: number;
  materialsCount?: number;
  expensesCount?: number;
}
