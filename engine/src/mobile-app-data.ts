import type { BackendInput } from './schema.ts';

type ContentTypes = NonNullable<BackendInput['contentTypes']>;
type SeedEntries = NonNullable<ContentTypes[number]['seed']>;

/** The id of the demo account: the first user that is seeded. */
export const DEMO_PERSON = 1;

const ROUNDS = 3;
const UNREAD = 5;

/** What a shop sends to a person. `order` is the number of an order, `product` the number of a product in the catalogue. */
const NOTIFICATIONS: readonly ((order: number, product: number) => { title: string; body: string })[] = [
  (order) => ({ title: 'Order received', body: `Thank you. We are preparing order ${String(order)}.` }),
  (order) => ({ title: 'Your order is on its way', body: `Order ${String(order)} left our store this morning.` }),
  (order) => ({ title: 'Delivered', body: `Order ${String(order)} was delivered. Enjoy it!` }),
  (_order, product) => ({ title: 'How was it?', body: `Rate Product ${String(product)} and help other people choose.` }),
  (_order, product) => ({ title: 'Back in stock', body: `Product ${String(product)} from your list is available again.` }),
  (_order, product) => ({ title: 'Price drop', body: `Product ${String(product)} costs less than last week.` }),
  () => ({ title: 'Weekend sale', body: 'Take 20% off furniture until Sunday evening.' }),
  () => ({ title: 'Free delivery', body: 'Delivery is free today for every order.' }),
  (order) => ({ title: 'Refund sent', body: `The refund for order ${String(order)} reaches you in three to five days.` }),
  () => ({ title: 'New sign-in', body: 'Someone signed in to your account from a new phone. Was it you?' }),
  () => ({ title: 'We answered your message', body: 'Support wrote back to you. Open Help to read it.' }),
  () => ({ title: 'Your cart is waiting', body: 'You left two products in your cart. They are still available.' }),
];

/** Oldest first, so the newest has the highest id. More than 30, the usual page, so a list has a second page. */
export function notificationRows(): Record<string, unknown>[] {
  const total = NOTIFICATIONS.length * ROUNDS;
  return Array.from({ length: total }, (_, index) => {
    const make = NOTIFICATIONS[index % NOTIFICATIONS.length];
    // The first messages of a round are about one order.
    const order = 10_482 + Math.floor(index / NOTIFICATIONS.length) * 137;
    return { person: DEMO_PERSON, ...make?.(order, 7 + index * 2), read: index < total - UNREAD };
  });
}

export const SUPPORT_MESSAGES: Record<string, unknown>[] = [
  { person: DEMO_PERSON, topic: 'order', message: 'Can I change the address of an order that is not sent yet?' },
  { person: DEMO_PERSON, topic: 'account', message: 'How do I get my receipts by email?' },
];

const article = (slug: string, en: [title: string, body: string], ar: [title: string, body: string]): SeedEntries[number] => ({
  slug,
  status: 'published',
  values: { en: { title: en[0], body: en[1] }, ar: { title: ar[0], body: ar[1] } },
});

export const HELP_ARTICLES: SeedEntries = [
  article(
    'track-an-order',
    ['Track an order', 'Open **Orders** and choose the order. You see where it is and the day it arrives.\n\nWe also send you a notification when it leaves our store.'],
    ['تتبّع طلبك', 'افتح **الطلبات** واختر الطلب. سترى مكانه ويوم وصوله.\n\nنرسل إليك إشعارًا أيضًا عندما يغادر متجرنا.'],
  ),
  article(
    'return-a-product',
    ['Return a product', 'You can return a product within 14 days.\n\n1. Open the order.\n2. Choose **Return**.\n3. Give the package to the driver.\n\nThe refund takes three to five days.'],
    ['إرجاع منتج', 'يمكنك إرجاع المنتج خلال 14 يومًا.\n\n1. افتح الطلب.\n2. اختر **إرجاع**.\n3. سلّم الطرد إلى السائق.\n\nيصل المبلغ خلال ثلاثة إلى خمسة أيام.'],
  ),
  article(
    'reset-your-password',
    ['Reset your password', 'Choose **Forgot password** on the sign-in screen and enter your email. We send you a code. Enter the code and a new password.\n\nYou then sign in again on every device.'],
    ['إعادة تعيين كلمة المرور', 'اختر **نسيت كلمة المرور** في شاشة الدخول وأدخل بريدك الإلكتروني. سنرسل إليك رمزًا. أدخل الرمز وكلمة مرور جديدة.\n\nبعد ذلك سجّل الدخول من جديد على كل أجهزتك.'],
  ),
  article(
    'choose-notifications',
    ['Choose your notifications', 'Open **Settings**, then **Notifications**. Turn off news and offers if you do not want them.\n\nYou still get messages about your orders.'],
    ['اختيار الإشعارات', 'افتح **الإعدادات** ثم **الإشعارات**. أوقف الأخبار والعروض إن لم تكن تريدها.\n\nستصلك رسائل طلباتك في كل الأحوال.'],
  ),
  article(
    'delete-your-account',
    ['Delete your account', 'Open **Profile** and choose **Delete account**. Enter your password to confirm.\n\nYour profile, photo and notifications are removed. This cannot be undone.'],
    ['حذف حسابك', 'افتح **الملف الشخصي** واختر **حذف الحساب**. أدخل كلمة المرور للتأكيد.\n\nسيُحذف ملفك وصورتك وإشعاراتك، ولا يمكن التراجع عن ذلك.'],
  ),
];
