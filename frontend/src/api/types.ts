export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  fieldErrors: Record<string, string>;
}

export type AccountType = 'PERSONAL' | 'CONJUNTA';
export type TransactionType = 'INGRESO' | 'GASTO' | 'TRANSFERENCIA';
export type BankCategory = 'TRADITIONAL' | 'ONLINE' | 'INVESTMENT' | 'OTHER';
export type AnalyticsPeriod = 'week' | 'month' | 'year';
export type AiChatMode = 'ASESOR_FINANCIERO' | 'CHAT_SIMPLE';

export interface BankInfo {
  code: string;
  name: string;
  category: BankCategory;
  brandColor: string;
}

export interface AuthMeResponse {
  authenticated: boolean;
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
}

export interface LogoutResponse {
  authenticated: boolean;
  message: string;
}

export interface AccountResponse {
  id: string;
  name: string;
  type: AccountType;
  balance: number;
  bankCode: string | null;
  bank: BankInfo | null;
  ownerId: string | null;
  ownerName: string | null;
  invitationCode: string | null;
  owner: boolean;
  participants: string[];
}

export interface CreateAccountRequest {
  name: string;
  type: AccountType;
  balance: number;
  bankCode?: string | null;
}

export interface UpdateAccountRequest {
  name: string;
  type: AccountType;
  balance?: number | null;
  bankCode?: string | null;
}

export interface JoinAccountRequest {
  invitationCode: string;
}

export interface TransactionResponse {
  id: string;
  concept: string;
  amount: number;
  type: TransactionType;
  category: string;
  date: string;
  accountId: string | null;
  accountName: string | null;
  accountBankCode: string | null;
  transferGroupId: string | null;
}

export interface CreateTransactionRequest {
  accountId: string;
  concept: string;
  amount: number;
  type: Exclude<TransactionType, 'TRANSFERENCIA'>;
  category?: string | null;
  date?: string | null;
}

export interface UpdateTransactionRequest {
  accountId: string;
  concept: string;
  amount: number;
  type: Exclude<TransactionType, 'TRANSFERENCIA'>;
  category?: string | null;
  date?: string | null;
}

export interface CreateTransferRequest {
  sourceAccountId: string;
  targetAccountId: string;
  amount: number;
  concept?: string | null;
  date?: string | null;
}

export interface TransactionQueryParams {
  type?: TransactionType;
  accountId?: string;
  category?: string;
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  size?: number;
}

export interface PagedResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface DashboardResponse {
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  monthlyNet: number;
  // Variaciones frente al mes anterior; null cuando la base anterior es
  // demasiado pequeña para que el porcentaje tenga sentido
  balanceVariationPercent: number | null;
  incomeVariationPercent: number | null;
  expensesVariationPercent: number | null;
  accounts: AccountResponse[];
  recentTransactions: TransactionResponse[];
}

export interface CategoryBreakdownItem {
  category: string;
  total: number;
  count: number;
  percentage: number;
}

export interface TimelinePoint {
  label: string;
  date: string;
  income: number;
  expenses: number;
  net: number;
}

export interface AnalyticsQueryParams {
  period?: AnalyticsPeriod;
  date?: string;
  accountId?: string;
}

export interface AnalyticsResponse {
  period: AnalyticsPeriod;
  referenceDate: string;
  startDate: string;
  endDate: string;
  totalIncome: number;
  totalExpenses: number;
  netBalance: number;
  // Null cuando los ingresos del período son demasiado pequeños
  savingsRate: number | null;
  expensesByCategory: CategoryBreakdownItem[];
  incomeByCategory: CategoryBreakdownItem[];
  timeline: TimelinePoint[];
}

export interface CategoryItemResponse {
  id: string;
  key: string;
  name: string;
  icon: string;
  colorHex: string;
  system: boolean;
}

export interface CategoriesCatalogResponse {
  categories: CategoryItemResponse[];
  availableIcons: string[];
}

export interface CreateCategoryRequest {
  name: string;
  icon: string;
  colorHex?: string | null;
}

export interface AiChatRequest {
  message: string;
  conversationId?: string | null;
  mode?: AiChatMode;
}

export interface AiChatResponse {
  reply: string;
  modelUsed: string;
  conversationId: string;
}

export interface AiCategorizeRequest {
  concept: string;
  type?: TransactionType | null;
}

export interface AiCategorizeResponse {
  category: string;
  confidence: number;
  reason: string;
}

export interface AiDocumentExtraction {
  financialDocument: boolean;
  concept: string | null;
  amount: number | null;
  type: TransactionType | null;
  category: string | null;
  detectedDate: string | null;
  confidence: number;
  reason: string | null;
}

export interface AiDocumentResponse {
  conversationId: string;
  fileName: string;
  extraction: AiDocumentExtraction;
}

export interface AiConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
  messageCount: number;
}

export interface AiMessageResponse {
  role: 'USUARIO' | 'ASISTENTE' | 'DOCUMENTO' | string;
  content: string;
  attachmentName: string | null;
  createdAt: string;
}

export type RecurringFrequency = 'MENSUAL' | 'SEMANAL' | 'ANUAL';

export interface RecurringResponse {
  id: string;
  concept: string;
  amount: number;
  type: Exclude<TransactionType, 'TRANSFERENCIA'>;
  category: string;
  frequency: RecurringFrequency;
  dayOfExecution: number;
  monthOfExecution: number | null;
  nextExecution: string | null;
  lastExecution: string | null;
  active: boolean;
  lastError: string | null;
  accountId: string;
  accountName: string | null;
}

export interface CreateRecurringRequest {
  accountId: string;
  concept: string;
  amount: number;
  type: Exclude<TransactionType, 'TRANSFERENCIA'>;
  category?: string;
  frequency: RecurringFrequency;
  dayOfExecution: number;
  monthOfExecution?: number | null;
}

export interface BudgetResponse {
  category: string;
  monthlyLimit: number;
  spentThisMonth: number;
  percentUsed: number;
}

export interface GoalResponse {
  id: string;
  name: string;
  icon: string;
  colorHex: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string | null;
  percentSaved: number;
}

export interface CreateGoalRequest {
  name: string;
  icon?: string;
  colorHex?: string;
  targetAmount: number;
  savedAmount?: number;
  targetDate?: string | null;
}

export interface BulkCreateTransactionsResponse {
  created: number;
  failed: number;
  errors: string[];
}
