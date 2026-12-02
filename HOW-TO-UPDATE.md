# How to update your website

Everything you'll want to change lives in **one file: `content.json`**. Open it in Notepad (or any text editor), change the words between the quote marks, save it, and upload it. That's it. No other file needs touching.

**Golden rules**
- Only change the words **inside** the quote marks `"like this"`.
- Keep every comma, colon and bracket where it is. If the site stops showing the special or the menu, a comma has probably gone missing. Undo your last change and try again.
- To check your file before uploading, paste it into https://jsonlint.com. It tells you exactly which line has a problem.

---

## 1. Today's special (every morning)

Find the `"special"` part at the top:

```json
"special": {
  "show": true,
  "date": "2026-11-27",
  "dish": "Mutton curry",
  "comesWith": "With basmati rice or roti, and salad.",
  "price": "R95",
  "soldOut": false
},
```

- **date:** today's date as year-month-day. The special only shows on that date, so if you forget to update it, the site won't show yesterday's food. It shows the week's set meals instead.
- **dish:** the name of the special. Write it exactly as it appears on the menu (for example `"Chicken Curry"`): on that date it's the only curry customers can add to an order.
- **comesWith:** what's on the plate.
- **price:** for example `"R95"`. Leave it as `""` and the site says "Price on WhatsApp".
- **soldOut:** change to `true` when it's finished. The site stamps it SOLD OUT and the button changes to "Ask what's next".
- **show:** change to `false` to hide the special completely.

### Set meals

```json
"setMeals": {
  "thursday": ["Tripe & Trotters"],
  "friday": ["Lamb/Mutton Curry", "Bunny Chow"],
  "sunday": ["Lamb Biryani (1kg)"],
  ...
}
```

Each day with a set meal shows on the home page, and on that day it's marked "Today". Write the dishes exactly as they're named on the menu. Leave a day as `""` if it has no set meal.

### Only today's curry can be ordered

Rowie cooks one curry a day, so the menu only lets customers add today's dish to an order:

- **A day with a special** (the `"special"` with today's date): only that dish.
- **A set meal day:** only that day's set meal dishes.
- **Any other day:** no curry until the special is posted; the menu says "Today's curry isn't posted yet" and offers a WhatsApp link.
- **Closed days:** nothing can be ordered.
- **Roti** (the group marked `"anyDay": true`) can be added any open day.

The other dishes still show on the menu, dimmed and marked "Not today".

### Posting today's curry from your phone (rowies.co.za/today/)

The easy way, no files to edit: open **https://rowies.co.za/today/** on your phone (save it to your home screen), type your PIN once, then:

- tap the dish you're cooking and press **Post today's curry**; the site updates straight away
- **It's sold out** when it's finished
- **Not cooking today** if there's no curry today (roti can still be ordered)
- **Undo today's post** to go back to normal (on Thursday, Friday and Sunday that means the set meal)

What you post only counts for that day, so tomorrow starts fresh. Customers who already have the site open see the change within a minute, or straight away when they come back to the page, without refreshing. On set meal days you don't need to post anything unless it sells out.

**The PIN** lives in Cloudflare, not in these files: Workers & Pages → rowies-indian-eatarii-and-spice → Settings → Variables and Secrets → `ROWIE_PIN` (type: Secret). Change it there any time. After 8 wrong tries a phone is locked out for 15 minutes.

## 2. Sold out on the menu or a spice

Every menu item and spice has `"soldOut": false`. Change it to `true` and the site crosses it out. Change it back tomorrow.

## 3. Opening hours

```json
"hours": {
  "confirmed": false,
  "monday": "closed",
  "tuesday": "09:00-18:00",
  ...
  "note": ""
}
```

- Write times as `"09:00-18:00"` (24-hour clock) or `"closed"`.
- Once the hours are right, change `"confirmed"` to `true`. That removes the "to be confirmed" note.
- **note:** anything extra, for example `"Closed on public holidays."` or `"Closing early on 24 December."`
- The "Open now / Closed" badge works itself out from these times, in Cape Town time.
- **Public holidays:** the site already knows South Africa's public holidays (including Easter and "Sunday holiday moves to Monday") and shows the shop as closed on them. Nothing to do.
- **closedDates:** any other day the shop is shut, for example a holiday the government announces at short notice or a family day off. Add dates as year-month-day: `"closedDates": ["2027-01-02"]`.

## 4. Menu

Each group (Curries, Biryani, Rotis and sides) has a list of items:

```json
{ "name": "Lamb curry", "description": "Lamb on the bone. With basmati rice or roti, and salad.", "price": "R110", "signature": true, "soldOut": false }
```

- **signature: true** means it also shows on the home page board. Keep it to two to four dishes.
- To **add** a dish, copy a whole line from `{` to `}`, paste it under the last one, and put a comma between them.
- To **remove** a dish, delete its whole line from `{` to `}` and the comma before it.
- A dish with an empty `"name"` stays hidden on the site, so you can add it now and fill in the name later.

## 5. Spices

Spices sit in groups (Masala, MSW ready mixes, Falooda mix, Spices, herbs and seeds), the same as the printed price list. Each spice is one line:

```json
{ "name": "Kashmiri Mix Masala", "prices": {"100g": "R32.95", "250g": "R79.95", "500g": "R149.95"}, "soldOut": false }
```

- **prices:** one entry per pack size. For a single size, write just one, like `{"100g": "R32.95"}`.
- Tapping a spice's name opens WhatsApp with the spice name already typed.
- A group's `"note"` shows under its name. Leave it as `""` for none.

Each menu group can also have a `"note"`, for example `"All curries come with basmati rice or roti, plus a side salad."`

## 6. Logo

Put the logo file in the `assets` folder (for example `assets/logo.png`) and set `"logo": "assets/logo.png"`. Until then, the site shows the name in type.

---

## Testing a change before customers see it

Add `?preview=soldout`, `?preview=special` or `?preview=none` to the end of the web address to see how those states look. These are test views only and don't change anything for customers.

Stuck? Send Coppice a WhatsApp with a screenshot.
