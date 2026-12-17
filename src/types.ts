export type SpouseRole = 'husband' | 'wife' | 'son' | 'daughter';
export type FamilyRole = SpouseRole;

export type GroceryCategory =
  | 'بقالة ومواد غذائية'
  | 'خضار وفواكه'
  | 'لحوم ودواجن'
  | 'منظفات ومستلزمات'
  | 'مخبوزات وحلويات'
  | 'صيدلية وعناية'
  | string;

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: SpouseRole;
}

export interface HouseholdMember {
  id: string;
  name: string;
  email?: string;
  password?: string;
  role: SpouseRole;
  joinedAt: string;
  lastActive: string;
  status?: 'active' | 'suspended';
}

export interface AdminUserView {
  id: string;
  name: string;
  email: string;
  role: SpouseRole;
  status: 'active' | 'suspended';
  joinedAt: string;
  lastActive: string;
  householdCode: string;
  householdTitle: string;
  requestsCount: number;
}

export interface AdminHouseholdView {
  inviteCode: string;
  title: string;
  createdAt: string;
  currency: string;
  membersCount: number;
  requestsCount: number;
  pendingCount: number;
  purchasedCount: number;
}

export interface AdminStats {
  totalHouseholds: number;
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  totalRequests: number;
  pendingRequests: number;
  purchasedRequests: number;
  totalSpent?: number;
}

export interface GroceryRequest {
  id: string;
  title: string;
  quantity?: string;
  category: string;
  urgency: 'normal' | 'urgent';
  notes?: string;
  addedBy: {
    id: string;
    name: string;
    role: SpouseRole;
  };
  createdAt: string;
  status: 'pending' | 'purchased';
  purchasedBy?: {
    id: string;
    name: string;
    role: SpouseRole;
  };
  purchasedAt?: string;
  price?: number;
  currency?: string;
}

export interface PushSubscriptionItem {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userId: string;
  role: SpouseRole;
  updatedAt: string;
  deviceName?: string;
}

export interface FixedExpenseItem {
  id: string;
  title: string;
  amount: number;
  category?: string;
  dueDate?: string;
  isPaid?: boolean;
  paidCycleKey?: string;
  notes?: string;
  updatedAt?: string;
}

export interface BankSmsTransaction {
  id: string;
  householdCode: string;
  rawText: string;
  sender?: string;
  amount: number;
  currency: string;
  merchant: string;
  cardLast4?: string;
  accountLast4?: string;
  type: 'pos' | 'online' | 'atm' | 'transfer_out' | 'transfer_in' | 'salary' | 'bill_payment' | 'deposit' | 'refund' | 'other';
  typeLabel: string;
  flow: 'debit' | 'credit';
  flowLabel: string;
  isAdditionToBalance: boolean;
  category: string;
  balance?: number;
  transactionDate?: string;
  receivedAt: string;
  status: 'new' | 'converted' | 'ignored';
  convertedRequestId?: string;
  convertedBy?: {
    id: string;
    name: string;
    role: SpouseRole;
  };
  notes?: string;
}

export interface BankSettings {
  autoConvertPurchases?: boolean;
  defaultCategory?: string;
  notifyOnSms?: boolean;
}

export interface HouseholdData {
  inviteCode: string;
  title?: string;
  createdAt: string;
  currency: string;
  monthlySalary?: number;
  salaryCycleStartDay?: number;
  shareSalaryWithHousehold?: boolean;
  fixedExpenses?: FixedExpenseItem[];
  fixedExpensesCycleKey?: string;
  bankTransactions?: BankSmsTransaction[];
  bankSettings?: BankSettings;
  members: HouseholdMember[];
  requests: GroceryRequest[];
  pushSubscriptions?: PushSubscriptionItem[];
}

export type RealtimeEvent =
  | {
      type: 'INIT';
      payload: HouseholdData;
    }
  | {
      type: 'ITEM_ADDED';
      payload: {
        request: GroceryRequest;
        actor: { id: string; name: string; role: SpouseRole };
      };
    }
  | {
      type: 'ITEM_PURCHASED';
      payload: {
        request: GroceryRequest;
        actor: { id: string; name: string; role: SpouseRole };
      };
    }
  | {
      type: 'ITEM_DELETED';
      payload: {
        requestId: string;
        actor: { id: string; name: string; role: SpouseRole };
      };
    }
  | {
      type: 'MEMBER_JOINED';
      payload: {
        member: HouseholdMember;
      };
    }
  | {
      type: 'BANK_TRANSACTION_ADDED';
      payload: {
        transaction: BankSmsTransaction;
        autoConvertedRequest?: GroceryRequest;
      };
    }
  | {
      type: 'BANK_TRANSACTION_UPDATED';
      payload: {
        transaction: BankSmsTransaction;
      };
    }
  | {
      type: 'BANK_TRANSACTION_DELETED';
      payload: {
        transactionId: string;
      };
    };
