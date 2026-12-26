# Arclivo public website navigation

The marketing pages and public status page use the same header and footer. The login link opens the existing login screen. All changes in this phase stay in the public website.

## Header

At 1024 px and above, Products, Solutions, Resources and Company each open a full-width menu. Pricing links directly to its page. Visitors can also search, switch language, log in or book a demo from the header.

- Click, Enter or Space toggles a menu. Down Arrow opens the menu and focuses its first link.
- Escape closes the menu and returns focus to its button. Clicking or moving focus outside the header closes the menu.
- Each menu includes a school photograph linking to a related page and a row of shortcuts. The mobile and desktop views share the link groups in `navigation/directory.ts`.

## Mobile navigation

Below 1024 px, a full-screen menu opens on the five main choices. Selecting a category shows its links, shortcuts and featured page. Main menu returns to the selected category button. Login and Book a Demo remain at the bottom. The menu keeps keyboard focus inside and pauses page scrolling until it closes.

## Search and language

The search button and Ctrl or Command + K open the public search dialog. With a query entered, Up and Down select results, Enter follows a result and Escape closes the dialog. The existing public index supplies results. Quick links and recent searches are available when the field is empty.

The language switch changes the navigation, search controls and footer between English and Hindi. Search entries use their Hindi title when available. The language preference survives reloads, and an explicit `?lang=hi` or `?lang=en` takes precedence.

## Footer

The five groups cover Products, Solutions, Resources, Company and Support & sales. Up to 850 px wide they expand individually. Policy links remain visible below the school illustration at every width. Back to top returns focus to the header logo and respects reduced motion.

## Checks

- Run the public marketing tests including `tests/public-navigation.test.tsx`.
- Check the header and footer in both languages at 320, 390, 768, 1024, 1280 and 1440 px.
- Check keyboard navigation, dismissals, focus return, body scroll restoration, saved language and opening a search result.
- Verify that every menu and footer destination has a matching page in the app router.
