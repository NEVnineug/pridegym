/*
 * Налаштування інтеграцій сайту Pride Elite Gym.
 * Змініть значення тут — перебудовувати сайт не потрібно.
 */
window.PRIDE_CONFIG = {
  /*
   * Куди надсилати заявки.
   *  - leadFormat: 'cf7'  — Contact Form 7 на поточному WordPress-сайті (форма #3677: ім'я + телефон).
   *                         Деталі заявки (зал, тренер, абонемент, UTM) дописуються до поля імені,
   *                         щоб менеджер бачив їх у листі.
   *  - leadFormat: 'json' — будь-який власний endpoint (CRM, Google Apps Script, Telegram-бот, Make/Zapier webhook):
   *                         POST application/json з усіма полями заявки.
   *  - leadEndpoint: ''   — вимкнути онлайн-відправку (користувач побачить пропозицію зателефонувати).
   */
  leadEndpoint: 'https://pridegym.com.ua/wp-json/contact-form-7/v1/contact-forms/3677/feedback',
  leadFormat: 'cf7',

  /*
   * Онлайн-оплата WayForPay через існуючий WordPress-обробник (action=generate_payment_link).
   * Працює лише коли новий сайт розміщено на тому ж домені, що й WordPress.
   * Якщо порожньо — замовлення абонемента надходить як заявка, менеджер надсилає посилання на оплату.
   * Приклад: '/wp-admin/admin-ajax.php'
   */
  paymentEndpoint: '',

  /* Google Tag Manager (контейнер з оригінального сайту). '' — вимкнути. */
  gtmId: 'GTM-W6NTQMS',
};
