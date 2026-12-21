// Arabic translations, keyed by the English text shown in the app.
// Text that appears on screen is translated automatically when the language is Arabic;
// sentences with numbers use {n}-style placeholders through t() in app.js.
window.I18N = {
  monthsAr: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  daysAr: ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
  ar: {
    // app & navigation
    'Expense tracker': 'مصروفي', 'Overview': 'الرئيسية', 'Add': 'إضافة', 'Dashboard': 'لوحة المتابعة', 'History': 'السجل', 'Cards': 'البطاقات', '27th': 'يوم 27', 'Settings': 'الإعدادات', 'Payday': 'الراتب',
    'Language': 'اللغة', 'English': 'English', 'العربية': 'العربية',
    // sync
    'Loading…': 'جارٍ التحميل…', 'Synced ✓': 'متزامن ✓', 'Syncing…': 'جارٍ المزامنة…', 'Offline': 'غير متصل', 'Sign in again': 'سجّل الدخول مجددًا', 'Sync error · retrying': 'خطأ في المزامنة · إعادة المحاولة', 'Server not set up': 'الخادم غير مُعدّ', 'On this phone only': 'على هذا الجوال فقط',
    'Sync now': 'زامن الآن', 'Signed in as': 'مسجّل الدخول باسم', 'Account & sync': 'الحساب والمزامنة',
    'Offline — changes are kept and sent when you are back online.': 'غير متصل — تُحفظ التغييرات وتُرسل عند عودة الاتصال.',
    'Your sign-in has expired. Sign in again to keep syncing.': 'انتهت صلاحية الدخول. سجّل الدخول مجددًا لمتابعة المزامنة.',
    'Could not reach the server — retrying.': 'تعذّر الوصول إلى الخادم — إعادة المحاولة.',
    'This copy of the app has no sync server — data stays on this phone.': 'هذه النسخة بلا خادم مزامنة — تبقى البيانات على هذا الجوال.',
    'Sign in again to sync': 'سجّل الدخول للمزامنة', 'Your changes are kept on this phone until you sign in. Tap here.': 'تغييراتك محفوظة على هذا الجوال حتى تسجّل الدخول. اضغط هنا.',
    'Sync server is not set up yet': 'خادم المزامنة غير مُعدّ بعد', 'Finish the Cloudflare setup.': 'أكمل إعداد Cloudflare.',
    'Version': 'الإصدار', 'Update now': 'حدّث الآن', 'Checking for updates…': 'جارٍ البحث عن تحديث…',
    // periods & toolbar
    'This month': 'هذا الشهر', 'Last month': 'الشهر الماضي', 'Pay cycle': 'دورة الراتب', '3 months': '3 أشهر', 'This year': 'هذه السنة', 'All time': 'كل الفترات', 'Custom': 'مخصص',
    'Search': 'بحث', 'Filters': 'الفلاتر', 'Clear all': 'مسح الكل', 'Share and export': 'مشاركة وتصدير', 'From date': 'من تاريخ', 'To date': 'إلى تاريخ',
    'Spending only': 'المصروفات فقط', 'Income only': 'الدخل فقط', 'No card': 'بدون بطاقة',
    // dashboard
    'Spent': 'المصروف', 'Income': 'الدخل', 'Net': 'الصافي', 'Avg per day': 'المتوسط اليومي', 'Saved & invested': 'الادخار والاستثمار', 'Transactions': 'العمليات', 'Biggest expense': 'أكبر مصروف',
    'Daily spending': 'المصروف اليومي', 'Weekly spending': 'المصروف الأسبوعي', 'Monthly spending': 'المصروف الشهري', 'Spending by category': 'المصروف حسب الفئة', 'By category': 'حسب الفئة', 'Top merchants': 'أكثر المتاجر', 'By day of week': 'حسب أيام الأسبوع', 'Month by month': 'شهرًا بشهر',
    'Tap a category to filter.': 'اضغط على فئة للتصفية.', 'Nothing in this range.': 'لا شيء في هذه الفترة.', 'Per day': 'يوميًا', 'Per week (Sat–Fri)': 'أسبوعيًا (السبت–الجمعة)', 'Per month': 'شهريًا', 'in SAR.': 'بالريال.',
    'vs previous period': 'عن الفترة السابقة', 'Left': 'المتبقي', 'Other categories': 'فئات أخرى',
    // categories
    'Groceries': 'البقالة', 'Food & dining': 'المطاعم والمقاهي', 'Transport & fuel': 'المواصلات والوقود', 'Bills & utilities': 'الفواتير والخدمات', 'Health': 'الصحة', 'Subscriptions': 'الاشتراكات', 'Shopping': 'التسوق', 'Travel': 'السفر', 'Kids & family': 'الأطفال والعائلة', 'Education': 'التعليم', 'Home': 'المنزل', 'Entertainment': 'الترفيه', 'Charity': 'الصدقات', 'Cash': 'نقدي', 'Transfers': 'التحويلات', 'Fees': 'الرسوم', 'Savings': 'الادخار', 'Investment': 'الاستثمار', 'Card payment': 'سداد البطاقة', 'Other': 'أخرى',
    // types
    'Purchase': 'شراء', 'Online purchase': 'شراء إلكتروني', 'ATM withdrawal': 'سحب صراف', 'Bill payment': 'سداد فاتورة', 'Transfer out': 'حوالة صادرة', 'Transfer in': 'حوالة واردة', 'Salary': 'راتب', 'Refund': 'استرداد', 'Fee': 'رسوم',
    // add
    'Paste a bank message': 'الصق رسالة البنك', 'Paste & read': 'الصق واقرأ', 'Read': 'اقرأ', 'Manual': 'يدوي', 'Clear': 'مسح',
    'Copy the SMS from your bank and paste it here — several at once works, separated by a blank line. Arabic and English both work. On Android you can also long-press the SMS → Share → Expenses.': 'انسخ رسالة البنك والصقها هنا — يمكنك لصق عدة رسائل بينها سطر فارغ. تعمل الرسائل العربية والإنجليزية. على أندرويد يمكنك الضغط مطولًا على الرسالة ← مشاركة ← مصروفي.',
    'Save': 'حفظ', 'Edit': 'تعديل', 'Discard': 'تجاهل', 'Save all': 'حفظ الكل', 'Original message': 'الرسالة الأصلية', 'No amount found': 'لم يُعثر على مبلغ',
    'Looks like a duplicate of an entry you already saved.': 'يبدو أنها مكررة لعملية محفوظة مسبقًا.', 'date not in message, set to today': 'لا يوجد تاريخ في الرسالة، تم اعتماد اليوم',
    'Clipboard is empty — copy the bank SMS first': 'الحافظة فارغة — انسخ رسالة البنك أولًا', 'Long-press the box and tap Paste': 'اضغط مطولًا على المربع ثم اختر لصق', 'Paste a bank message first.': 'الصق رسالة البنك أولًا.',
    // history
    'Select': 'تحديد', 'Done': 'تم', 'Newest first': 'الأحدث أولًا', 'Oldest first': 'الأقدم أولًا', 'Largest first': 'الأكبر أولًا', 'Smallest first': 'الأصغر أولًا', 'Sort': 'ترتيب',
    'Out': 'صادر', 'In': 'وارد', 'All': 'الكل', 'None': 'لا شيء', 'Delete': 'حذف', 'Share': 'مشاركة', 'Category': 'الفئة', 'Nothing matches.': 'لا توجد نتائج.',
    'Try a wider period or clear some filters.': 'جرّب فترة أوسع أو امسح بعض الفلاتر.', 'Paste a bank message on the Add tab to get started.': 'الصق رسالة بنكية من صفحة الإضافة للبدء.',
    'Tap transactions to select them first': 'اضغط على العمليات لتحديدها أولًا', 'Undo': 'تراجع', 'Deleted': 'تم الحذف', 'Updated': 'تم التحديث', 'Saved': 'تم الحفظ',
    // filters sheet
    'Show': 'عرض', 'Everything': 'الكل', 'Spending': 'المصروفات', 'Amount (SAR)': 'المبلغ (ريال)', 'Min': 'الأدنى', 'Max': 'الأعلى', 'Type': 'النوع', 'Card': 'البطاقة', 'Currency': 'العملة', 'Reset': 'إعادة ضبط', 'Cancel': 'إلغاء', 'Close': 'إغلاق',
    // edit sheet
    'Add transaction': 'إضافة عملية', 'Check before saving': 'راجع قبل الحفظ', 'Edit transaction': 'تعديل العملية', 'Amount': 'المبلغ', 'Merchant / name': 'المتجر / الاسم', 'Date': 'التاريخ', 'Time': 'الوقت', 'More details': 'تفاصيل أكثر', 'Card last 4': 'آخر 4 أرقام', 'Card kind': 'نوع البطاقة', 'Note': 'ملاحظة', 'Optional': 'اختياري', '+ New': '+ جديدة', 'New category name': 'اسم الفئة الجديدة', 'Credit': 'ائتمانية', 'Debit': 'خصم', 'Set category': 'تعيين الفئة',
    // share
    'Share & export': 'المشاركة والتصدير', 'Summary as text': 'ملخص نصي', 'Totals, top categories and merchants — for WhatsApp, email, notes': 'الإجماليات وأبرز الفئات والمتاجر — لواتساب أو البريد أو الملاحظات', 'Copy': 'نسخ',
    'Summary picture': 'صورة ملخص', 'A clean image card of where the money went': 'بطاقة صورة توضح أين صُرفت الأموال', 'PDF report': 'تقرير PDF', 'Full report with tables — use Save as PDF or Share on the print screen': 'تقرير كامل بالجداول — اختر حفظ كـ PDF أو مشاركة من شاشة الطباعة', 'Create': 'إنشاء',
    'Spreadsheet (CSV)': 'جدول بيانات (CSV)', 'Every transaction, opens in Excel, Numbers and Google Sheets': 'كل العمليات، يفتح في Excel وNumbers وجداول Google',
    'Nothing to share — widen the period or filters.': 'لا يوجد ما يُشارك — وسّع الفترة أو الفلاتر.', 'Copied': 'تم النسخ', 'Copied — paste it anywhere': 'تم النسخ — الصقه في أي مكان', 'Saved to your downloads': 'حُفظ في التنزيلات', 'Printing is not available here.': 'الطباعة غير متاحة هنا.',
    'Where it went': 'أين ذهبت الأموال', 'No spending in this period.': 'لا مصروفات في هذه الفترة.', 'Top categories': 'أبرز الفئات', 'Transaction': 'عملية',
    // cards
    'Credit cards': 'البطاقات الائتمانية', 'Add card': 'إضافة بطاقة', 'Add credit card': 'إضافة بطاقة ائتمانية', 'Edit card': 'تعديل البطاقة', 'Set it up': 'إعداد',
    'Purchases with a matching last-4 build each statement. Payment messages are matched to the card and clear the due amount.': 'تُحتسب المشتريات ذات الأرقام الأربعة المطابقة في كشف كل بطاقة، وتُطابق رسائل السداد مع البطاقة لتصفير المستحق.',
    'No cards yet.': 'لا توجد بطاقات بعد.', 'Add a credit card with its statement day and due day. You will see what is due, when, and get a warning a week before.': 'أضف بطاقة ائتمانية مع يوم الكشف ويوم الاستحقاق، وسترى المستحق وموعده وتنبيهًا قبل أسبوع.',
    'Left to pay': 'المتبقي للسداد', 'Statement': 'الكشف', 'Paid since': 'المسدد منذ الكشف', 'Due date': 'تاريخ الاستحقاق', 'New spend': 'مصروف جديد', 'Next statement': 'الكشف القادم', 'Statement day': 'يوم الكشف', 'Payment due day': 'يوم الاستحقاق', 'Credit limit (SAR)': 'الحد الائتماني (ريال)', 'Last 4 digits': 'آخر 4 أرقام', 'Name': 'الاسم',
    'Nothing due': 'لا يوجد مستحق', 'Paid': 'مسدد', 'Due today': 'مستحق اليوم', 'Remove': 'إزالة', 'Card saved': 'تم حفظ البطاقة', 'Payment logged': 'تم تسجيل السداد', 'limit used': 'من الحد مستخدم',
    'Reminders on your phone': 'تذكيرات على جوالك', 'Download calendar reminders (.ics)': 'تنزيل تذكيرات التقويم (.ics)',
    "This page can't send notifications by itself. Download a calendar file and open it on your phone: it adds repeating reminders for each card's due date (3 days and 1 day before) and for the 27th.": 'لا يرسل التطبيق إشعارات بنفسه. نزّل ملف التقويم وافتحه على جوالك: يضيف تذكيرات متكررة لاستحقاق كل بطاقة (قبل 3 أيام ويوم) وليوم 27.',
    'Consider paying part of it before the statement.': 'يُفضّل سداد جزء منها قبل الكشف.',
    // plan
    'Payday checklist': 'قائمة يوم الراتب', 'Monthly plan': 'الخطة الشهرية', 'Expected income (SAR)': 'الدخل المتوقع (ريال)', 'Payday (day of month)': 'يوم الراتب (من الشهر)', 'Savings transfer (SAR)': 'تحويل الادخار (ريال)', 'Investment transfer (SAR)': 'تحويل الاستثمار (ريال)', 'Monthly bills': 'الفواتير الشهرية', 'Add bill': 'إضافة فاتورة', 'Save plan': 'حفظ الخطة',
    'Log salary / income': 'سجّل الراتب / الدخل', 'Transfer to savings': 'حوّل إلى الادخار', 'Transfer to investments': 'حوّل إلى الاستثمار', 'found in messages': 'موجود في الرسائل', 'set amount': 'حدّد المبلغ',
    'Ticking an item logs it as a transaction with the planned amount (untick to remove it). Salary is ticked for you when a salary message is logged.': 'التأشير على بند يسجّله كعملية بالمبلغ المخطط (أزل التأشير لحذفها). يُؤشَّر الراتب تلقائيًا عند تسجيل رسالة الراتب.',
    'No bills yet — add rent, phone, electricity, school fees…': 'لا توجد فواتير بعد — أضف الإيجار والجوال والكهرباء والرسوم الدراسية…', 'Plan saved': 'تم حفظ الخطة', 'Rates saved': 'تم حفظ الأسعار',
    // settings
    'Exchange rates to SAR': 'أسعار الصرف إلى الريال', "Dashboard totals convert foreign amounts with these rates. Edit them if your bank's rate differs.": 'تُحوَّل المبالغ الأجنبية في الإجماليات بهذه الأسعار. عدّلها إذا اختلف سعر بنكك.', 'Save rates': 'حفظ الأسعار',
    'Backup & restore': 'النسخ الاحتياطي والاستعادة', 'A backup file is a copy you control. Export one now and then (to Files, iCloud or Drive); importing adds anything missing.': 'ملف النسخة الاحتياطية نسخة تحت تصرفك. صدّرها من حين لآخر (إلى الملفات أو iCloud أو Drive)؛ الاستيراد يضيف ما ينقص.',
    'Export backup': 'تصدير نسخة', 'Import backup': 'استيراد نسخة', 'Delete all data': 'حذف كل البيانات', 'Tap again to delete everything': 'اضغط مجددًا لحذف كل شيء', 'All data deleted': 'تم حذف كل البيانات',
    'That file is not an expense tracker backup.': 'هذا الملف ليس نسخة احتياطية للتطبيق.',
    'Could not save on this phone — storage may be full.': 'تعذّر الحفظ على هذا الجوال — قد تكون الذاكرة ممتلئة.', 'Could not open storage on this phone.': 'تعذّر فتح التخزين على هذا الجوال.',
    // templated (used with t(key, {n:..}))
    '{n} transactions': '{n} عملية', '{n} transaction': 'عملية واحدة', '{n} selected': '{n} محددة', '{n} saved': 'تم حفظ {n}', '{n} deleted': 'تم حذف {n}', '{n} moved to {c}': 'نُقلت {n} إلى {c}',
    'Show {n} results': 'عرض {n} نتيجة', 'Show {n} result': 'عرض نتيجة واحدة', '{n} messages read': 'قُرئت {n} رسائل', 'Restored · {n} new transactions': 'تمت الاستعادة · {n} عملية جديدة',
    'Due in {n} days': 'مستحق خلال {n} أيام', 'Due in {n} day': 'مستحق خلال يوم', 'Overdue {n} days': 'متأخر {n} أيام', 'Overdue {n} day': 'متأخر يوم',
    'Mark SAR {n} paid': 'سجّل سداد {n} ريال', '{p}% of SAR {n} limit used': '{p}٪ من حد {n} ريال مستخدم', 'Left to pay on the {d} statement': 'المتبقي للسداد من كشف {d}',
    'Payday tasks: {n} left': 'مهام الراتب: متبقٍ {n}', 'Payday in {n} days': 'الراتب بعد {n} أيام', 'Payday in {n} day': 'الراتب غدًا', 'Income, bills, savings and investments are on the checklist.': 'الدخل والفواتير والادخار والاستثمار في القائمة.',
    '{a} of {b} done': '{a} من {b} مكتمل', 'Cycle starting {d}': 'دورة تبدأ {d}', 'Every {d}: log your income, pay the bills, move money to savings and investments. Next payday: {n}.': 'كل يوم {d}: سجّل دخلك وسدّد الفواتير وحوّل للادخار والاستثمار. الراتب القادم: {n}.',
    '{n} is overdue': '{n} متأخرة السداد', '{n} was due on {d}. Pay it to avoid late fees.': '{n} كانت مستحقة في {d}. سدّدها لتجنب رسوم التأخير.', '{n} to pay by {d}.': '{n} للسداد قبل {d}.', '{n} is at {p}% of its limit': '{n} عند {p}٪ من الحد',
    'Credit card ••{n} appears in your messages.': 'البطاقة الائتمانية ••{n} تظهر في رسائلك.', 'Synced {n} min ago': 'تمت المزامنة قبل {n} دقيقة', 'Synced just now': 'تمت المزامنة الآن',
    '{n} transactions. Both phones keep a full offline copy; the server keeps the master copy.': '{n} عملية. يحتفظ كل جوال بنسخة كاملة دون اتصال، والخادم يحفظ النسخة الرئيسية.',
    '{n} changes waiting': '{n} تغييرات بانتظار الإرسال', 'Moved to {c}': 'نُقلت إلى {c}', '“{m}” will be {c} from now on': '«{m}» ستُصنّف {c} من الآن'
  }
};
