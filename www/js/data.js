// ============================================================
// M-PESA TRACKER — data.js
// Sample data, categories, and budget configuration
// ============================================================

const CATEGORIES = {
  income:           { label: 'Income',            icon: 'trending-up',     color: '#2E7D32', bg: '#E8F5E9' },
  family_support:   { label: 'Family Support',    icon: 'users',           color: '#1565C0', bg: '#E3F2FD' },
  food_groceries:   { label: 'Food & Groceries',  icon: 'shopping-basket', color: '#E65100', bg: '#FFF3E0' },
  transport:        { label: 'Transport',          icon: 'car',             color: '#6A1B9A', bg: '#F3E5F5' },
  rent:             { label: 'Rent',               icon: 'home',            color: '#37474F', bg: '#ECEFF1' },
  bills:            { label: 'Bills & Utilities',  icon: 'zap',             color: '#F57F17', bg: '#FFFDE7' },
  shopping:         { label: 'Shopping',           icon: 'shopping-bag',    color: '#AD1457', bg: '#FCE4EC' },
  airtime_data:     { label: 'Airtime & Data',     icon: 'smartphone',      color: '#00838F', bg: '#E0F7FA' },
  entertainment:    { label: 'Entertainment',      icon: 'monitor',         color: '#558B2F', bg: '#F1F8E9' },
  loans_fuliza:     { label: 'Loans & Fuliza',     icon: 'refresh-cw',      color: '#BF360C', bg: '#FBE9E7' },
  bank_transfers:   { label: 'Bank Transfers',     icon: 'landmark',        color: '#1A237E', bg: '#E8EAF6' },
  cash_withdrawals: { label: 'Cash Withdrawals',   icon: 'banknote',        color: '#4E342E', bg: '#EFEBE9' },
  school_fees:      { label: 'School Fees',        icon: 'book-open',       color: '#004D40', bg: '#E0F2F1' },
  betting:          { label: 'Betting',            icon: 'target',          color: '#880E4F', bg: '#FCE4EC' },
  unknown:          { label: 'Unknown',            icon: 'help-circle',     color: '#757575', bg: '#F5F5F5' }
};

const TRANSACTION_TYPES = {
  receive_money:  { label: 'Received',      icon: 'arrow-down-left',   color: 'success', sign: +1 },
  send_money:     { label: 'Sent',          icon: 'arrow-up-right',    color: 'expense', sign: -1 },
  buy_goods:      { label: 'Buy Goods',     icon: 'shopping-cart',     color: 'expense', sign: -1 },
  paybill:        { label: 'Paybill',       icon: 'file-text',         color: 'expense', sign: -1 },
  withdraw:       { label: 'Withdraw',      icon: 'banknote',          color: 'expense', sign: -1 },
  airtime:        { label: 'Airtime',       icon: 'smartphone',        color: 'expense', sign: -1 },
  bank_transfer:  { label: 'Bank Transfer', icon: 'landmark',          color: 'neutral', sign: -1 },
  fuliza_borrow:  { label: 'Fuliza',        icon: 'refresh-cw',        color: 'warning', sign: +1 },
  fuliza_repay:   { label: 'Fuliza Repay',  icon: 'check-circle',      color: 'neutral', sign: -1 },
  deposit:        { label: 'Deposit',       icon: 'arrow-down-circle', color: 'success', sign: +1 },
  reversal:       { label: 'Reversal',      icon: 'rotate-ccw',        color: 'success', sign: +1 }
};

const SAMPLE_TRANSACTIONS = [
  // ── APRIL 2026 ──────────────────────────────────────────
  {
    id: 'TX001', code: 'SBN4721KA', type: 'receive_money',
    name: 'Horizon Digital Ltd', phone: '+254700123456', paybill: null, till: null, account: null,
    amount: 52000, fee: 0, balance: 52000, date: '2026-04-01T09:05:00',
    category: 'income',
    raw: 'SBN4721KA Confirmed.You have received KES52,000.00 from HORIZON DIGITAL LTD 0700123456 on 1/4/26 at 9:05 AM.New M-PESA balance is KES52,000.00.'
  },
  {
    id: 'TX002', code: 'SBN4725MB', type: 'paybill',
    name: 'Pangani Apartments', phone: null, paybill: '111222', till: null, account: 'APT4B',
    amount: 15000, fee: 200, balance: 36800, date: '2026-04-01T10:15:00',
    category: 'rent',
    raw: 'SBN4725MB Confirmed.KES15,000.00 paid to PANGANI APARTMENTS.Account Number APT4B.on 1/4/26 at 10:15 AM.New M-PESA balance is KES36,800.00.Transaction cost, KES200.00.'
  },
  {
    id: 'TX003', code: 'SBN4801NC', type: 'buy_goods',
    name: 'Naivas Supermarket', phone: null, paybill: null, till: '123456', account: null,
    amount: 2850, fee: 0, balance: 33950, date: '2026-04-02T11:30:00',
    category: 'food_groceries',
    raw: 'SBN4801NC Confirmed.KES2,850.00 paid to NAIVAS SUPERMARKET on 2/4/26 at 11:30 AM.New M-PESA balance is KES33,950.00.Transaction cost, KES0.00.'
  },
  {
    id: 'TX004', code: 'SBN4812PD', type: 'paybill',
    name: 'KPLC Prepaid', phone: null, paybill: '888880', till: null, account: '31209876543',
    amount: 1500, fee: 35, balance: 32415, date: '2026-04-02T13:00:00',
    category: 'bills',
    raw: 'SBN4812PD Confirmed.KES1,500.00 paid to KPLC PREPAID.Account Number 31209876543.on 2/4/26 at 1:00 PM.New M-PESA balance is KES32,415.00.Transaction cost, KES35.00.'
  },
  {
    id: 'TX005', code: 'SBN4834QE', type: 'send_money',
    name: 'Grace Wanjiru (Mum)', phone: '+254723456789', paybill: null, till: null, account: null,
    amount: 4000, fee: 65, balance: 28350, date: '2026-04-03T08:20:00',
    category: 'family_support',
    raw: 'SBN4834QE Confirmed.You have sent KES4,000.00 to GRACE WANJIRU 0723456789 on 3/4/26 at 8:20 AM.New M-PESA balance is KES28,350.00.Transaction cost, KES65.00.'
  },
  {
    id: 'TX006', code: 'SBN4852RF', type: 'buy_goods',
    name: 'Java House – Westlands', phone: null, paybill: null, till: '345678', account: null,
    amount: 720, fee: 0, balance: 27630, date: '2026-04-04T08:55:00',
    category: 'food_groceries',
    raw: 'SBN4852RF Confirmed.KES720.00 paid to JAVA HOUSE WESTLANDS on 4/4/26 at 8:55 AM.New M-PESA balance is KES27,630.00.'
  },
  {
    id: 'TX007', code: 'SBN4903SG', type: 'buy_goods',
    name: 'Quickmart – Kileleshwa', phone: null, paybill: null, till: '234567', account: null,
    amount: 1980, fee: 0, balance: 25650, date: '2026-04-05T15:10:00',
    category: 'food_groceries',
    raw: 'SBN4903SG Confirmed.KES1,980.00 paid to QUICKMART KILELESHWA on 5/4/26 at 3:10 PM.New M-PESA balance is KES25,650.00.'
  },
  {
    id: 'TX008', code: 'SBN4921TH', type: 'airtime',
    name: 'Safaricom Airtime', phone: null, paybill: null, till: null, account: null,
    amount: 200, fee: 0, balance: 25450, date: '2026-04-05T17:30:00',
    category: 'airtime_data',
    raw: 'SBN4921TH Confirmed.You bought KES200.00 of airtime on 5/4/26 at 5:30 PM.New M-PESA balance is KES25,450.00.Transaction cost, KES0.00.'
  },
  {
    id: 'TX009', code: 'SBN4944UI', type: 'paybill',
    name: 'Nairobi City Water', phone: null, paybill: '444400', till: null, account: 'NW-00123',
    amount: 600, fee: 0, balance: 24850, date: '2026-04-06T10:05:00',
    category: 'bills',
    raw: 'SBN4944UI Confirmed.KES600.00 paid to NAIROBI CITY WATER.Account Number NW-00123.on 6/4/26 at 10:05 AM.New M-PESA balance is KES24,850.00.'
  },
  {
    id: 'TX010', code: 'SBN4967VJ', type: 'withdraw',
    name: 'M-PESA Agent – Westlands', phone: null, paybill: null, till: null, account: '403721',
    amount: 5000, fee: 87, balance: 19763, date: '2026-04-07T12:30:00',
    category: 'cash_withdrawals',
    raw: 'SBN4967VJ Confirmed.You have withdrawn KES5,000.00 from Agent JOHN NJOROGE Store 403721 on 7/4/26 at 12:30 PM.New M-PESA balance is KES19,763.00.Transaction cost, KES87.00.'
  },
  {
    id: 'TX011', code: 'SBN5001WK', type: 'paybill',
    name: 'Bolt Kenya', phone: null, paybill: '898989', till: null, account: '07RIDE',
    amount: 380, fee: 0, balance: 19383, date: '2026-04-08T07:45:00',
    category: 'transport',
    raw: 'SBN5001WK Confirmed.KES380.00 paid to BOLT KENYA.Account Number 07RIDE.on 8/4/26 at 7:45 AM.New M-PESA balance is KES19,383.00.'
  },
  {
    id: 'TX012', code: 'SBN5023XL', type: 'send_money',
    name: 'Mary Wanjiku (Sister)', phone: '+254734567890', paybill: null, till: null, account: null,
    amount: 2000, fee: 33, balance: 17350, date: '2026-04-09T14:00:00',
    category: 'family_support',
    raw: 'SBN5023XL Confirmed.You have sent KES2,000.00 to MARY WANJIKU 0734567890 on 9/4/26 at 2:00 PM.New M-PESA balance is KES17,350.00.Transaction cost, KES33.00.'
  },
  {
    id: 'TX013', code: 'SBN5044YM', type: 'paybill',
    name: 'DSTV Kenya', phone: null, paybill: '425200', till: null, account: '7234891',
    amount: 1850, fee: 35, balance: 15465, date: '2026-04-10T09:15:00',
    category: 'entertainment',
    raw: 'SBN5044YM Confirmed.KES1,850.00 paid to DSTV KENYA.Account Number 7234891.on 10/4/26 at 9:15 AM.New M-PESA balance is KES15,465.00.Transaction cost, KES35.00.'
  },
  {
    id: 'TX014', code: 'SBN5071ZN', type: 'paybill',
    name: 'Safaricom Postpaid', phone: null, paybill: '100100', till: null, account: '0712000001',
    amount: 1200, fee: 35, balance: 14230, date: '2026-04-11T10:00:00',
    category: 'bills',
    raw: 'SBN5071ZN Confirmed.KES1,200.00 paid to SAFARICOM POSTPAID.Account Number 0712000001.on 11/4/26 at 10:00 AM.New M-PESA balance is KES14,230.00.Transaction cost, KES35.00.'
  },
  {
    id: 'TX015', code: 'SBN5099AO', type: 'buy_goods',
    name: 'Shell Petrol – Westlands', phone: null, paybill: null, till: '456789', account: null,
    amount: 3500, fee: 0, balance: 10730, date: '2026-04-12T18:00:00',
    category: 'transport',
    raw: 'SBN5099AO Confirmed.KES3,500.00 paid to SHELL PETROL WESTLANDS on 12/4/26 at 6:00 PM.New M-PESA balance is KES10,730.00.'
  },
  {
    id: 'TX016', code: 'SBN5121BP', type: 'buy_goods',
    name: 'KFC – Junction Mall', phone: null, paybill: null, till: '567890', account: null,
    amount: 1150, fee: 0, balance: 9580, date: '2026-04-13T13:20:00',
    category: 'food_groceries',
    raw: 'SBN5121BP Confirmed.KES1,150.00 paid to KFC JUNCTION on 13/4/26 at 1:20 PM.New M-PESA balance is KES9,580.00.'
  },
  {
    id: 'TX017', code: 'SBN5145CQ', type: 'fuliza_borrow',
    name: 'Fuliza M-PESA', phone: null, paybill: null, till: null, account: null,
    amount: 2000, fee: 0, balance: 11580, date: '2026-04-14T09:00:00',
    category: 'loans_fuliza',
    raw: 'Your Fuliza M-PESA limit is KES5,000.00.You have used KES2,000.00.Repayment KES2,059.00 will be made within 1 days.'
  },
  {
    id: 'TX018', code: 'SBN5162DR', type: 'buy_goods',
    name: 'Quickmart – Westlands', phone: null, paybill: null, till: '234567', account: null,
    amount: 2200, fee: 0, balance: 9380, date: '2026-04-15T16:40:00',
    category: 'food_groceries',
    raw: 'SBN5162DR Confirmed.KES2,200.00 paid to QUICKMART WESTLANDS on 15/4/26 at 4:40 PM.New M-PESA balance is KES9,380.00.'
  },
  {
    id: 'TX019', code: 'SBN5183ES', type: 'buy_goods',
    name: 'Carrefour – The Hub', phone: null, paybill: null, till: '789012', account: null,
    amount: 5500, fee: 0, balance: 3880, date: '2026-04-16T12:15:00',
    category: 'shopping',
    raw: 'SBN5183ES Confirmed.KES5,500.00 paid to CARREFOUR THE HUB on 16/4/26 at 12:15 PM.New M-PESA balance is KES3,880.00.'
  },
  {
    id: 'TX020', code: 'SBN5204FT', type: 'send_money',
    name: 'Peter Mwangi (Dad)', phone: '+254745678901', paybill: null, till: null, account: null,
    amount: 3000, fee: 51, balance: 829, date: '2026-04-17T10:30:00',
    category: 'family_support',
    raw: 'SBN5204FT Confirmed.You have sent KES3,000.00 to PETER MWANGI 0745678901 on 17/4/26 at 10:30 AM.New M-PESA balance is KES829.00.Transaction cost, KES51.00.'
  },
  {
    id: 'TX021', code: 'SBN5228GU', type: 'fuliza_repay',
    name: 'Fuliza Repayment', phone: null, paybill: null, till: null, account: null,
    amount: 2059, fee: 0, balance: 0, date: '2026-04-18T09:05:00',
    category: 'loans_fuliza',
    raw: 'SBN5228GU Confirmed.Your Fuliza M-PESA repayment of KES2,059.00 was successful on 18/4/26 at 9:05 AM.'
  },
  {
    id: 'TX022', code: 'SBN5301HV', type: 'receive_money',
    name: 'Samuel Otieno (Freelance)', phone: '+254756789012', paybill: null, till: null, account: null,
    amount: 8000, fee: 0, balance: 8000, date: '2026-04-25T14:00:00',
    category: 'income',
    raw: 'SBN5301HV Confirmed.You have received KES8,000.00 from SAMUEL OTIENO 0756789012 on 25/4/26 at 2:00 PM.New M-PESA balance is KES8,000.00.'
  },
  {
    id: 'TX023', code: 'SBN5322IW', type: 'buy_goods',
    name: 'Naivas Supermarket', phone: null, paybill: null, till: '123456', account: null,
    amount: 1800, fee: 0, balance: 6200, date: '2026-04-26T11:00:00',
    category: 'food_groceries',
    raw: 'SBN5322IW Confirmed.KES1,800.00 paid to NAIVAS SUPERMARKET on 26/4/26 at 11:00 AM.New M-PESA balance is KES6,200.00.'
  },
  {
    id: 'TX024', code: 'SBN5344JX', type: 'bank_transfer',
    name: 'Equity Bank – Savings', phone: null, paybill: '247247', till: null, account: '1234567890',
    amount: 5000, fee: 33, balance: 1167, date: '2026-04-28T09:30:00',
    category: 'bank_transfers',
    raw: 'SBN5344JX Confirmed.KES5,000.00 paid to EQUITY BANK.Account Number 1234567890.on 28/4/26 at 9:30 AM.New M-PESA balance is KES1,167.00.Transaction cost, KES33.00.'
  },
  {
    id: 'TX025', code: 'SBN5367KY', type: 'airtime',
    name: 'Safaricom Airtime', phone: null, paybill: null, till: null, account: null,
    amount: 100, fee: 0, balance: 1067, date: '2026-04-30T19:00:00',
    category: 'airtime_data',
    raw: 'SBN5367KY Confirmed.You bought KES100.00 of airtime on 30/4/26 at 7:00 PM.New M-PESA balance is KES1,067.00.'
  },

  // ── MAY 2026 ────────────────────────────────────────────
  {
    id: 'TX026', code: 'SBN5401LZ', type: 'receive_money',
    name: 'Horizon Digital Ltd', phone: '+254700123456', paybill: null, till: null, account: null,
    amount: 52000, fee: 0, balance: 53067, date: '2026-05-01T09:02:00',
    category: 'income',
    raw: 'SBN5401LZ Confirmed.You have received KES52,000.00 from HORIZON DIGITAL LTD 0700123456 on 1/5/26 at 9:02 AM.New M-PESA balance is KES53,067.00.'
  },
  {
    id: 'TX027', code: 'SBN5424MA', type: 'paybill',
    name: 'Pangani Apartments', phone: null, paybill: '111222', till: null, account: 'APT4B',
    amount: 15000, fee: 200, balance: 37867, date: '2026-05-01T10:20:00',
    category: 'rent',
    raw: 'SBN5424MA Confirmed.KES15,000.00 paid to PANGANI APARTMENTS.Account Number APT4B.on 1/5/26 at 10:20 AM.New M-PESA balance is KES37,867.00.Transaction cost, KES200.00.'
  },
  {
    id: 'TX028', code: 'SBN5447NB', type: 'buy_goods',
    name: 'Naivas Supermarket', phone: null, paybill: null, till: '123456', account: null,
    amount: 3200, fee: 0, balance: 34667, date: '2026-05-02T10:45:00',
    category: 'food_groceries',
    raw: 'SBN5447NB Confirmed.KES3,200.00 paid to NAIVAS SUPERMARKET on 2/5/26 at 10:45 AM.New M-PESA balance is KES34,667.00.'
  },
  {
    id: 'TX029', code: 'SBN5471OC', type: 'paybill',
    name: 'KPLC Prepaid', phone: null, paybill: '888880', till: null, account: '31209876543',
    amount: 2000, fee: 35, balance: 32632, date: '2026-05-03T11:00:00',
    category: 'bills',
    raw: 'SBN5471OC Confirmed.KES2,000.00 paid to KPLC PREPAID.Account Number 31209876543.on 3/5/26 at 11:00 AM.New M-PESA balance is KES32,632.00.Transaction cost, KES35.00.'
  },
  {
    id: 'TX030', code: 'SBN5494PD', type: 'send_money',
    name: 'Grace Wanjiru (Mum)', phone: '+254723456789', paybill: null, till: null, account: null,
    amount: 4000, fee: 65, balance: 28567, date: '2026-05-04T08:10:00',
    category: 'family_support',
    raw: 'SBN5494PD Confirmed.You have sent KES4,000.00 to GRACE WANJIRU 0723456789 on 4/5/26 at 8:10 AM.New M-PESA balance is KES28,567.00.Transaction cost, KES65.00.'
  },
  {
    id: 'TX031', code: 'SBN5512QE', type: 'paybill',
    name: 'Bolt Kenya', phone: null, paybill: '898989', till: null, account: '07RIDE',
    amount: 420, fee: 0, balance: 28147, date: '2026-05-05T07:50:00',
    category: 'transport',
    raw: 'SBN5512QE Confirmed.KES420.00 paid to BOLT KENYA on 5/5/26 at 7:50 AM.New M-PESA balance is KES28,147.00.'
  },
  {
    id: 'TX032', code: 'SBN5534RF', type: 'airtime',
    name: 'Safaricom Airtime', phone: null, paybill: null, till: null, account: null,
    amount: 300, fee: 0, balance: 27847, date: '2026-05-05T18:00:00',
    category: 'airtime_data',
    raw: 'SBN5534RF Confirmed.You bought KES300.00 of airtime on 5/5/26 at 6:00 PM.New M-PESA balance is KES27,847.00.'
  },
  {
    id: 'TX033', code: 'SBN5556SG', type: 'buy_goods',
    name: 'Java House – Westlands', phone: null, paybill: null, till: '345678', account: null,
    amount: 780, fee: 0, balance: 27067, date: '2026-05-06T08:40:00',
    category: 'food_groceries',
    raw: 'SBN5556SG Confirmed.KES780.00 paid to JAVA HOUSE WESTLANDS on 6/5/26 at 8:40 AM.New M-PESA balance is KES27,067.00.'
  },
  {
    id: 'TX034', code: 'SBN5578TH', type: 'withdraw',
    name: 'M-PESA Agent – Parklands', phone: null, paybill: null, till: null, account: '512344',
    amount: 8000, fee: 115, balance: 18952, date: '2026-05-07T12:00:00',
    category: 'cash_withdrawals',
    raw: 'SBN5578TH Confirmed.You have withdrawn KES8,000.00 from Agent AMINA HASSAN Store 512344 on 7/5/26 at 12:00 PM.New M-PESA balance is KES18,952.00.Transaction cost, KES115.00.'
  },
  {
    id: 'TX035', code: 'SBN5601UI', type: 'buy_goods',
    name: 'Chicken Inn – Sarit', phone: null, paybill: null, till: '678901', account: null,
    amount: 890, fee: 0, balance: 18062, date: '2026-05-08T13:30:00',
    category: 'food_groceries',
    raw: 'SBN5601UI Confirmed.KES890.00 paid to CHICKEN INN SARIT on 8/5/26 at 1:30 PM.New M-PESA balance is KES18,062.00.'
  },
  {
    id: 'TX036', code: 'SBN5623VJ', type: 'paybill',
    name: 'Safaricom Postpaid', phone: null, paybill: '100100', till: null, account: '0712000001',
    amount: 1200, fee: 35, balance: 16827, date: '2026-05-09T10:00:00',
    category: 'bills',
    raw: 'SBN5623VJ Confirmed.KES1,200.00 paid to SAFARICOM POSTPAID on 9/5/26 at 10:00 AM.New M-PESA balance is KES16,827.00.Transaction cost, KES35.00.'
  },
  {
    id: 'TX037', code: 'SBN5645WK', type: 'paybill',
    name: 'Nairobi City Water', phone: null, paybill: '444400', till: null, account: 'NW-00123',
    amount: 600, fee: 0, balance: 16227, date: '2026-05-10T09:30:00',
    category: 'bills',
    raw: 'SBN5645WK Confirmed.KES600.00 paid to NAIROBI CITY WATER on 10/5/26 at 9:30 AM.New M-PESA balance is KES16,227.00.'
  },
  {
    id: 'TX038', code: 'SBN5667XL', type: 'buy_goods',
    name: 'Quickmart – Kileleshwa', phone: null, paybill: null, till: '234567', account: null,
    amount: 2800, fee: 0, balance: 13427, date: '2026-05-11T16:00:00',
    category: 'food_groceries',
    raw: 'SBN5667XL Confirmed.KES2,800.00 paid to QUICKMART KILELESHWA on 11/5/26 at 4:00 PM.New M-PESA balance is KES13,427.00.'
  },
  {
    id: 'TX039', code: 'SBN5689YM', type: 'buy_goods',
    name: 'Shell Petrol – Westlands', phone: null, paybill: null, till: '456789', account: null,
    amount: 4000, fee: 0, balance: 9427, date: '2026-05-12T17:30:00',
    category: 'transport',
    raw: 'SBN5689YM Confirmed.KES4,000.00 paid to SHELL PETROL WESTLANDS on 12/5/26 at 5:30 PM.New M-PESA balance is KES9,427.00.'
  },
  {
    id: 'TX040', code: 'SBN5712ZN', type: 'send_money',
    name: 'James Kamau (Brother)', phone: '+254767890123', paybill: null, till: null, account: null,
    amount: 5000, fee: 65, balance: 4362, date: '2026-05-13T11:00:00',
    category: 'family_support',
    raw: 'SBN5712ZN Confirmed.You have sent KES5,000.00 to JAMES KAMAU 0767890123 on 13/5/26 at 11:00 AM.New M-PESA balance is KES4,362.00.Transaction cost, KES65.00.'
  },
  {
    id: 'TX041', code: 'SBN5734AO', type: 'receive_money',
    name: 'David Njoroge (Friend)', phone: '+254778901234', paybill: null, till: null, account: null,
    amount: 2000, fee: 0, balance: 6362, date: '2026-05-14T14:30:00',
    category: 'income',
    raw: 'SBN5734AO Confirmed.You have received KES2,000.00 from DAVID NJOROGE 0778901234 on 14/5/26 at 2:30 PM.New M-PESA balance is KES6,362.00.'
  },
  {
    id: 'TX042', code: 'SBN5756BP', type: 'paybill',
    name: 'DSTV Kenya', phone: null, paybill: '425200', till: null, account: '7234891',
    amount: 1850, fee: 35, balance: 4477, date: '2026-05-15T09:00:00',
    category: 'entertainment',
    raw: 'SBN5756BP Confirmed.KES1,850.00 paid to DSTV KENYA on 15/5/26 at 9:00 AM.New M-PESA balance is KES4,477.00.Transaction cost, KES35.00.'
  },
  {
    id: 'TX043', code: 'SBN5778CQ', type: 'buy_goods',
    name: 'Carrefour – The Hub', phone: null, paybill: null, till: '789012', account: null,
    amount: 2400, fee: 0, balance: 2077, date: '2026-05-16T13:00:00',
    category: 'shopping',
    raw: 'SBN5778CQ Confirmed.KES2,400.00 paid to CARREFOUR THE HUB on 16/5/26 at 1:00 PM.New M-PESA balance is KES2,077.00.'
  },
  {
    id: 'TX044', code: 'SBN5801DR', type: 'fuliza_borrow',
    name: 'Fuliza M-PESA', phone: null, paybill: null, till: null, account: null,
    amount: 3500, fee: 0, balance: 5577, date: '2026-05-20T09:00:00',
    category: 'loans_fuliza',
    raw: 'Your Fuliza M-PESA limit is KES5,000.00.You have used KES3,500.00.Repayment KES3,602.00 will be made within 1 days.'
  },
  {
    id: 'TX045', code: 'SBN5823ES', type: 'paybill',
    name: "St. Mary's School", phone: null, paybill: '303030', till: null, account: 'FEES-101',
    amount: 12000, fee: 167, balance: 0, date: '2026-05-21T10:00:00',
    category: 'school_fees',
    raw: 'SBN5823ES Confirmed.KES12,000.00 paid to ST MARYS SCHOOL.Account Number FEES-101.on 21/5/26 at 10:00 AM.New M-PESA balance is KES0.00.Transaction cost, KES167.00.'
  },
  {
    id: 'TX046', code: 'SBN5845FT', type: 'receive_money',
    name: 'Horizon Digital Ltd', phone: '+254700123456', paybill: null, till: null, account: null,
    amount: 52000, fee: 0, balance: 52000, date: '2026-05-26T09:05:00',
    category: 'income',
    raw: 'SBN5845FT Confirmed.You have received KES52,000.00 from HORIZON DIGITAL LTD 0700123456 on 26/5/26 at 9:05 AM.New M-PESA balance is KES52,000.00.'
  },
  {
    id: 'TX047', code: 'SBN5867GU', type: 'fuliza_repay',
    name: 'Fuliza Repayment', phone: null, paybill: null, till: null, account: null,
    amount: 3602, fee: 0, balance: 48398, date: '2026-05-26T09:06:00',
    category: 'loans_fuliza',
    raw: 'SBN5867GU Confirmed.Your Fuliza M-PESA repayment of KES3,602.00 was successful on 26/5/26 at 9:06 AM.'
  },
  {
    id: 'TX048', code: 'SBN5889HV', type: 'bank_transfer',
    name: 'Equity Bank – Savings', phone: null, paybill: '247247', till: null, account: '1234567890',
    amount: 10000, fee: 105, balance: 38293, date: '2026-05-27T10:00:00',
    category: 'bank_transfers',
    raw: 'SBN5889HV Confirmed.KES10,000.00 paid to EQUITY BANK.Account Number 1234567890.on 27/5/26 at 10:00 AM.New M-PESA balance is KES38,293.00.Transaction cost, KES105.00.'
  },
  {
    id: 'TX049', code: 'SBN5912IW', type: 'buy_goods',
    name: 'Naivas Supermarket', phone: null, paybill: null, till: '123456', account: null,
    amount: 2100, fee: 0, balance: 36193, date: '2026-05-28T15:30:00',
    category: 'food_groceries',
    raw: 'SBN5912IW Confirmed.KES2,100.00 paid to NAIVAS SUPERMARKET on 28/5/26 at 3:30 PM.New M-PESA balance is KES36,193.00.'
  },
  {
    id: 'TX050', code: 'SBN5934JX', type: 'airtime',
    name: 'Safaricom Airtime', phone: null, paybill: null, till: null, account: null,
    amount: 500, fee: 0, balance: 35693, date: '2026-05-30T08:00:00',
    category: 'airtime_data',
    raw: 'SBN5934JX Confirmed.You bought KES500.00 of airtime on 30/5/26 at 8:00 AM.New M-PESA balance is KES35,693.00.'
  },

  // ── JUNE 2026 ────────────────────────────────────────────
  {
    id: 'TX051', code: 'SBN6001KY', type: 'paybill',
    name: 'Pangani Apartments', phone: null, paybill: '111222', till: null, account: 'APT4B',
    amount: 15000, fee: 200, balance: 20493, date: '2026-06-01T10:10:00',
    category: 'rent',
    raw: 'SBN6001KY Confirmed.KES15,000.00 paid to PANGANI APARTMENTS.Account Number APT4B.on 1/6/26 at 10:10 AM.New M-PESA balance is KES20,493.00.Transaction cost, KES200.00.'
  },
  {
    id: 'TX052', code: 'SBN6024LZ', type: 'buy_goods',
    name: 'Naivas Supermarket', phone: null, paybill: null, till: '123456', account: null,
    amount: 3400, fee: 0, balance: 17093, date: '2026-06-02T11:15:00',
    category: 'food_groceries',
    raw: 'SBN6024LZ Confirmed.KES3,400.00 paid to NAIVAS SUPERMARKET on 2/6/26 at 11:15 AM.New M-PESA balance is KES17,093.00.'
  },
  {
    id: 'TX053', code: 'SBN6047MA', type: 'paybill',
    name: 'KPLC Prepaid', phone: null, paybill: '888880', till: null, account: '31209876543',
    amount: 1800, fee: 35, balance: 15258, date: '2026-06-03T10:00:00',
    category: 'bills',
    raw: 'SBN6047MA Confirmed.KES1,800.00 paid to KPLC PREPAID on 3/6/26 at 10:00 AM.New M-PESA balance is KES15,258.00.Transaction cost, KES35.00.'
  },
  {
    id: 'TX054', code: 'SBN6069NB', type: 'send_money',
    name: 'Grace Wanjiru (Mum)', phone: '+254723456789', paybill: null, till: null, account: null,
    amount: 5000, fee: 65, balance: 10193, date: '2026-06-04T08:00:00',
    category: 'family_support',
    raw: 'SBN6069NB Confirmed.You have sent KES5,000.00 to GRACE WANJIRU 0723456789 on 4/6/26 at 8:00 AM.New M-PESA balance is KES10,193.00.Transaction cost, KES65.00.'
  },
  {
    id: 'TX055', code: 'SBN6091OC', type: 'buy_goods',
    name: 'Quickmart – Kileleshwa', phone: null, paybill: null, till: '234567', account: null,
    amount: 2600, fee: 0, balance: 7593, date: '2026-06-05T16:00:00',
    category: 'food_groceries',
    raw: 'SBN6091OC Confirmed.KES2,600.00 paid to QUICKMART KILELESHWA on 5/6/26 at 4:00 PM.New M-PESA balance is KES7,593.00.'
  },
  {
    id: 'TX056', code: 'SBN6114PD', type: 'buy_goods',
    name: 'Java House – Westlands', phone: null, paybill: null, till: '345678', account: null,
    amount: 850, fee: 0, balance: 6743, date: '2026-06-06T09:00:00',
    category: 'food_groceries',
    raw: 'SBN6114PD Confirmed.KES850.00 paid to JAVA HOUSE WESTLANDS on 6/6/26 at 9:00 AM.New M-PESA balance is KES6,743.00.'
  },
  {
    id: 'TX057', code: 'SBN6136QE', type: 'withdraw',
    name: 'M-PESA Agent – CBD', phone: null, paybill: null, till: null, account: '701234',
    amount: 3000, fee: 52, balance: 3691, date: '2026-06-08T13:00:00',
    category: 'cash_withdrawals',
    raw: 'SBN6136QE Confirmed.You have withdrawn KES3,000.00 from Agent KIBERA AGENTS Store 701234 on 8/6/26 at 1:00 PM.New M-PESA balance is KES3,691.00.Transaction cost, KES52.00.'
  },
  {
    id: 'TX058', code: 'SBN6159RF', type: 'paybill',
    name: 'Safaricom Postpaid', phone: null, paybill: '100100', till: null, account: '0712000001',
    amount: 1200, fee: 35, balance: 2456, date: '2026-06-09T10:30:00',
    category: 'bills',
    raw: 'SBN6159RF Confirmed.KES1,200.00 paid to SAFARICOM POSTPAID on 9/6/26 at 10:30 AM.New M-PESA balance is KES2,456.00.Transaction cost, KES35.00.'
  },
  {
    id: 'TX059', code: 'SBN6182SG', type: 'buy_goods',
    name: 'Carrefour – The Hub', phone: null, paybill: null, till: '789012', account: null,
    amount: 4800, fee: 0, balance: 0, date: '2026-06-10T14:00:00',
    category: 'shopping',
    raw: 'SBN6182SG Confirmed.KES4,800.00 paid to CARREFOUR THE HUB on 10/6/26 at 2:00 PM.New M-PESA balance is KES0.00.'
  },
  {
    id: 'TX060', code: 'SBN6204TH', type: 'receive_money',
    name: 'Horizon Digital Ltd', phone: '+254700123456', paybill: null, till: null, account: null,
    amount: 52000, fee: 0, balance: 52000, date: '2026-06-11T09:00:00',
    category: 'income',
    raw: 'SBN6204TH Confirmed.You have received KES52,000.00 from HORIZON DIGITAL LTD 0700123456 on 11/6/26 at 9:00 AM.New M-PESA balance is KES52,000.00.'
  },
  {
    id: 'TX061', code: 'SBN6227UI', type: 'bank_transfer',
    name: 'Equity Bank – Savings', phone: null, paybill: '247247', till: null, account: '1234567890',
    amount: 15000, fee: 167, balance: 36833, date: '2026-06-11T09:30:00',
    category: 'bank_transfers',
    raw: 'SBN6227UI Confirmed.KES15,000.00 paid to EQUITY BANK.Account Number 1234567890.on 11/6/26 at 9:30 AM.New M-PESA balance is KES36,833.00.Transaction cost, KES167.00.'
  },
  {
    id: 'TX062', code: 'SBN6249VJ', type: 'buy_goods',
    name: 'Shell Petrol – Westlands', phone: null, paybill: null, till: '456789', account: null,
    amount: 4500, fee: 0, balance: 32333, date: '2026-06-12T17:00:00',
    category: 'transport',
    raw: 'SBN6249VJ Confirmed.KES4,500.00 paid to SHELL PETROL WESTLANDS on 12/6/26 at 5:00 PM.New M-PESA balance is KES32,333.00.'
  },
  {
    id: 'TX063', code: 'SBN6272WK', type: 'airtime',
    name: 'Safaricom Airtime', phone: null, paybill: null, till: null, account: null,
    amount: 200, fee: 0, balance: 32133, date: '2026-06-13T11:00:00',
    category: 'airtime_data',
    raw: 'SBN6272WK Confirmed.You bought KES200.00 of airtime on 13/6/26 at 11:00 AM.New M-PESA balance is KES32,133.00.'
  },
  {
    id: 'TX064', code: 'SBN6294XL', type: 'send_money',
    name: 'Mary Wanjiku (Sister)', phone: '+254734567890', paybill: null, till: null, account: null,
    amount: 3000, fee: 51, balance: 29082, date: '2026-06-14T09:00:00',
    category: 'family_support',
    raw: 'SBN6294XL Confirmed.You have sent KES3,000.00 to MARY WANJIKU 0734567890 on 14/6/26 at 9:00 AM.New M-PESA balance is KES29,082.00.Transaction cost, KES51.00.'
  },
  {
    id: 'TX065', code: 'SBN6317YM', type: 'buy_goods',
    name: 'KFC – Junction Mall', phone: null, paybill: null, till: '567890', account: null,
    amount: 1250, fee: 0, balance: 27832, date: '2026-06-15T13:30:00',
    category: 'food_groceries',
    raw: 'SBN6317YM Confirmed.KES1,250.00 paid to KFC JUNCTION on 15/6/26 at 1:30 PM.New M-PESA balance is KES27,832.00.'
  },
  {
    id: 'TX066', code: 'SBN6339ZN', type: 'paybill',
    name: 'Nairobi City Water', phone: null, paybill: '444400', till: null, account: 'NW-00123',
    amount: 600, fee: 0, balance: 27232, date: '2026-06-16T10:00:00',
    category: 'bills',
    raw: 'SBN6339ZN Confirmed.KES600.00 paid to NAIROBI CITY WATER on 16/6/26 at 10:00 AM.New M-PESA balance is KES27,232.00.'
  },
  {
    id: 'TX067', code: 'SBN6362AO', type: 'fuliza_borrow',
    name: 'Fuliza M-PESA', phone: null, paybill: null, till: null, account: null,
    amount: 1500, fee: 0, balance: 28732, date: '2026-06-17T08:00:00',
    category: 'loans_fuliza',
    raw: 'Your Fuliza M-PESA limit is KES5,000.00.You have used KES1,500.00.Repayment KES1,544.00 will be made within 1 days.'
  },
  {
    id: 'TX068', code: 'SBN6384BP', type: 'paybill',
    name: 'Bolt Kenya', phone: null, paybill: '898989', till: null, account: '07RIDE',
    amount: 460, fee: 0, balance: 28272, date: '2026-06-18T07:40:00',
    category: 'transport',
    raw: 'SBN6384BP Confirmed.KES460.00 paid to BOLT KENYA on 18/6/26 at 7:40 AM.New M-PESA balance is KES28,272.00.'
  },
  {
    id: 'TX069', code: 'SBN6407CQ', type: 'buy_goods',
    name: 'Chicken Inn – Sarit', phone: null, paybill: null, till: '678901', account: null,
    amount: 950, fee: 0, balance: 27322, date: '2026-06-19T13:00:00',
    category: 'food_groceries',
    raw: 'SBN6407CQ Confirmed.KES950.00 paid to CHICKEN INN SARIT on 19/6/26 at 1:00 PM.New M-PESA balance is KES27,322.00.'
  },
  {
    id: 'TX070', code: 'SBN6429DR', type: 'withdraw',
    name: 'M-PESA Agent – Westlands', phone: null, paybill: null, till: null, account: '403721',
    amount: 5000, fee: 87, balance: 22235, date: '2026-06-20T11:30:00',
    category: 'cash_withdrawals',
    raw: 'SBN6429DR Confirmed.You have withdrawn KES5,000.00 from Agent JOHN NJOROGE Store 403721 on 20/6/26 at 11:30 AM.New M-PESA balance is KES22,235.00.Transaction cost, KES87.00.'
  },
  {
    id: 'TX071', code: 'SBN6452ES', type: 'send_money',
    name: 'John Mwema (Uncle)', phone: '+254789012345', paybill: null, till: null, account: null,
    amount: 2000, fee: 33, balance: 20202, date: '2026-06-21T10:00:00',
    category: 'family_support',
    raw: 'SBN6452ES Confirmed.You have sent KES2,000.00 to JOHN MWEMA 0789012345 on 21/6/26 at 10:00 AM.New M-PESA balance is KES20,202.00.Transaction cost, KES33.00.'
  },
  {
    id: 'TX072', code: 'SBN6474FT', type: 'buy_goods',
    name: 'Naivas Supermarket', phone: null, paybill: null, till: '123456', account: null,
    amount: 1650, fee: 0, balance: 18552, date: '2026-06-22T10:30:00',
    category: 'food_groceries',
    raw: 'SBN6474FT Confirmed.KES1,650.00 paid to NAIVAS SUPERMARKET on 22/6/26 at 10:30 AM.New M-PESA balance is KES18,552.00.'
  }
];

// Default budget limits (KES)
const DEFAULT_BUDGETS = {
  food_groceries:   { limit: 12000, period: 'monthly' },
  transport:        { limit: 5000,  period: 'monthly' },
  rent:             { limit: 16000, period: 'monthly' },
  bills:            { limit: 5000,  period: 'monthly' },
  shopping:         { limit: 6000,  period: 'monthly' },
  family_support:   { limit: 10000, period: 'monthly' },
  entertainment:    { limit: 3000,  period: 'monthly' },
  airtime_data:     { limit: 1000,  period: 'monthly' },
  cash_withdrawals: { limit: 10000, period: 'monthly' }
};

// M-Pesa fee schedule (send money / paybill)
const MPESA_FEE_SCHEDULE = [
  { min: 1,     max: 100,    fee: 0   },
  { min: 101,   max: 500,    fee: 7   },
  { min: 501,   max: 1000,   fee: 13  },
  { min: 1001,  max: 1500,   fee: 23  },
  { min: 1501,  max: 2500,   fee: 33  },
  { min: 2501,  max: 3500,   fee: 51  },
  { min: 3501,  max: 5000,   fee: 65  },
  { min: 5001,  max: 7500,   fee: 87  },
  { min: 7501,  max: 10000,  fee: 105 },
  { min: 10001, max: 15000,  fee: 167 },
  { min: 15001, max: 20000,  fee: 185 },
  { min: 20001, max: 35000,  fee: 197 },
  { min: 35001, max: 50000,  fee: 278 }
];

function getMpesaFee(amount) {
  const tier = MPESA_FEE_SCHEDULE.find(t => amount >= t.min && amount <= t.max);
  return tier ? tier.fee : 309;
}
