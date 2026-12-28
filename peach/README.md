# Тренировки с Юлей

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

## Как работает сайт

В начале страницы можно посмотреть три короткие тренировки. Нажатие на упражнение запускает видео с нужной секунды. Ролики загружаются только по запросу. Личные занятия, план и ведение по-прежнему согласуются с Юлей. Подбор из трёх вопросов формирует текст заявки в браузере. Отправить его в директ может только сама посетительница.

Канал стоит 990 ₽ за один календарный месяц. При доступном магазине кнопка ведёт на [страницу оформления](https://yulia-training.marsel01042002.chatgpt.site/peach/checkout/). Покупательница подтверждает Telegram в боте и платит в виджете ЮКассы на сайте. Бот выдаёт персональное приглашение после серверной проверки. Если магазин отключён, сайт предлагает связаться с Юлей. [Как подключить канал и магазин](club/README.md).

## Где что лежит

- Ветка `main` содержит страницу, обработчики и тесты. Для GitHub Pages в папку `peach` ветки `cinematic-preview-pages` попадают только `index.html`, `site.js`, `style.css`, `assets`, `fonts`, `media` и `.nojekyll`.
- [Публичная копия у бота](https://yulia-training.marsel01042002.chatgpt.site/peach/) использует тот же дизайн. Видео она получает с GitHub Pages. Встроенная оплата доступна только на домене сервера.
- Локальный просмотр страницы требует HTTP-сервера с поддержкой запросов Range для точной перемотки роликов. Например, из корня репозитория можно запустить `npx http-server . -a 127.0.0.1 -p 8080` и перейти на `http://127.0.0.1:8080/peach/`.
- Для изменения цены канала нужны согласованные правки в HTML, текстах и карточках бота, форме оформления, проверке цены в JS и константе `PRICE` в `club/src/core.mjs`. Для другого продукта используйте новый SKU. Проверьте переходы перед включением продаж.

## Материалы Юли

Кадры и снимки из [Telegram Юли](https://t.me/pshlnht) — [обложка](https://t.me/pshlnht/696), [худи](https://t.me/pshlnht/665), [у зеркала](https://t.me/pshlnht/755), [фото дома](https://t.me/pshlnht/554), [тренировка](https://t.me/pshlnht/650), [с гантелями](https://t.me/pshlnht/747). [Неделя в зале](https://t.me/pshlnht/22) включает [вторник](https://t.me/pshlnht/34), [четверг](https://t.me/pshlnht/44) и [субботу](https://t.me/pshlnht/52). Видеофайлы без звука. В основе рассказа о тренере — её публикации [о зале](https://t.me/pshlnht/64), [первых тренировках](https://t.me/pshlnht/87) и [двух годах работы](https://t.me/pshlnht/517). Шрифты Onest, Sofia Sans Condensed и Caveat размещены локально с лицензиями в папке `fonts`.
