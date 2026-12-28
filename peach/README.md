# Тренировки с Юлей 🍑

[Открыть сайт](https://mynameisnastasya.github.io/yulia-training/peach/) · [Пример недели](https://mynameisnastasya.github.io/yulia-training/peach/#club) · [Сравнение цен](https://mynameisnastasya.github.io/yulia-training/peach/#prices)

## Ссылки для сторис

| Тема | Куда ведёт |
| --- | --- |
| С чего начать | [Подбор за три вопроса](https://mynameisnastasya.github.io/yulia-training/peach/?format=quiz) |
| Готовые тренировки в Telegram | [990 ₽ за месяц](https://mynameisnastasya.github.io/yulia-training/peach/?format=club) |
| Занятие по видеосвязи | [1 500 ₽ за 60 минут](https://mynameisnastasya.github.io/yulia-training/peach/?format=live) |
| Личный план | [2 900 ₽ за 4 недели](https://mynameisnastasya.github.io/yulia-training/peach/?format=plan) |
| С ведением | [6 500 ₽ за 4 недели](https://mynameisnastasya.github.io/yulia-training/peach/?format=coach) |
| Вопрос тренеру | [Связаться с Юлей](https://mynameisnastasya.github.io/yulia-training/peach/?format=help) |

## Запись

Посетительница выбирает формат сама или отвечает на три вопроса. Сайт собирает текст заявки в браузере. Его можно скопировать и отправить Юле в Instagram. Второй путь открывает [бота](https://t.me/YuliaPeachBot), который по коду формата, места и цели составляет сообщение для директа. Заявку отправляет сама посетительница. Юля согласует детали, оплату и доступ в переписке.

ЮКасса пока не подключена. Для запуска прямой оплаты понадобится сервер с реквизитами магазина Юли. Он должен определять цену по коду услуги, создавать платёж с защитой от повторов и сверять статус и сумму через API перед выдачей доступа. Секретные ключи нельзя размещать в файлах сайта. Для привязки приглашения к покупательнице нужен подтверждённый пользователь Telegram.

## Редактирование и проверка

Весь сайт находится в папке `peach`. Для локального запуска из этой папки достаточно `python3 -m http.server 8080 --bind 127.0.0.1`. Сборки и внешних библиотек нет. Ветка `main` содержит код и тест, для GitHub Pages файлы сайта лежат в папке `peach` ветки `cinematic-preview-pages`.

Цены и описания редактируются в `index.html`. Сумма в заявке берётся из карточки. При смене цен обновите также упоминания в тексте страницы, метаданные и соответствующий раздел [бота](../bot/flow.mjs). Для сверки запустите из корня ветки `main` команду `node --test peach/tests/offers.test.mjs bot/flow.test.mjs`. После замены фото или текстов на первом экране обновите картинку для пересылки ссылки `assets/share.jpg`.

## Материалы

Снимки и кадры тренировок из Telegram Юли — [обложка](https://t.me/pshlnht/351), [выпады](https://t.me/pshlnht/324), [вторник](https://t.me/pshlnht/34), [два года тренировок](https://t.me/pshlnht/517), [фото дома](https://t.me/pshlnht/554). [Программа недели](https://t.me/pshlnht/22) ведёт к открытым разборам упражнений. Шрифты Onest, Sofia Sans Condensed и Caveat размещены локально с лицензиями в папке `fonts`.
