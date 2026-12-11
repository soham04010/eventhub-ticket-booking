import { expect, test } from '@playwright/test';
import path from 'path';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs', 'screenshots');

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

test.describe('EventPulse End-to-End Flow (Real Backend + Fresh SQLite)', () => {
  test('full lifecycle: register, non-admin guard, admin creates events, search, book 2 tickets, cancel, sold-out & past disabled', async ({
    page,
  }) => {
    // 1. Register a new standard user
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-auth-login.png') });

    await page.getByRole('button', { name: /create account/i }).click();
    await page.getByLabel(/full name/i).fill('Maya Lin');
    await page.getByLabel(/email/i).fill('maya@example.com');
    await page.getByLabel(/^password$/i).fill('Password123!');
    await page.getByRole('button', { name: /^register$/i }).click();

    await expect(page.getByRole('heading', { name: /explore upcoming events/i })).toBeVisible();

    // Non-admin user must NOT see Admin Console
    await expect(page.getByRole('button', { name: /admin console/i })).toHaveCount(0);
    await page.getByRole('button', { name: /account menu/i }).click();
    await page.getByRole('menuitem', { name: /sign out/i }).click();

    // 2. Admin logs in and creates upcoming, sold-out, and near-start events
    await page.getByLabel(/email/i).fill('admin@e2e.local');
    await page.getByLabel(/^password$/i).fill('Admin123!');
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page.getByRole('button', { name: /admin console/i })).toBeVisible();
    await page.getByRole('button', { name: /admin console/i }).click();
    await expect(page.getByRole('heading', { name: /admin console/i })).toBeVisible();

    const future7Days = toLocalDateTimeInput(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
    const future10Days = toLocalDateTimeInput(new Date(Date.now() + 10 * 24 * 60 * 60 * 1000));
    const future2Hours = toLocalDateTimeInput(new Date(Date.now() + 2 * 60 * 60 * 1000));

    const createEventViaDrawer = async (opts: {
      code: string;
      name: string;
      venue: string;
      category: string;
      dateTime: string;
      price: string;
      seats: string;
      description?: string;
    }) => {
      await page.getByRole('button', { name: /add event/i }).click();
      const drawer = page.getByRole('dialog', { name: /add new event/i });
      await drawer.getByLabel(/event code/i).fill(opts.code);
      await drawer.getByLabel(/event name/i).fill(opts.name);
      await drawer.getByLabel(/venue/i).fill(opts.venue);
      await drawer.getByLabel(/category/i).selectOption(opts.category);
      await drawer.getByLabel(/date & time/i).fill(opts.dateTime);
      await drawer.getByLabel(/ticket price/i).fill(opts.price);
      await drawer.getByLabel(/seats available/i).fill(opts.seats);
      if (opts.description) {
        await drawer.getByLabel(/description/i).fill(opts.description);
      }
      await drawer.getByRole('button', { name: /create event/i }).click();
      await expect(drawer).toBeHidden();
    };

    // Event 1: Bookable concert
    await createEventViaDrawer({
      code: 'CON-E2E-01',
      name: 'Midnight Jazz Showcase',
      venue: 'Skyline Hall',
      category: 'concert',
      dateTime: future7Days,
      price: '75',
      seats: '10',
      description: 'Live quartet performance under the skyline.',
    });
    await expect(page.getByText('Midnight Jazz Showcase')).toBeVisible();

    // Event 2: Sold-out event
    await createEventViaDrawer({
      code: 'SOL-E2E-02',
      name: 'Sold Out Gala',
      venue: 'Grand Theatre',
      category: 'theatre',
      dateTime: future10Days,
      price: '120',
      seats: '0',
    });
    await expect(page.getByText('Sold Out Gala')).toBeVisible();

    // Event 3: Event starting in 2 hours (for past-event disabled check)
    await createEventViaDrawer({
      code: 'PST-E2E-03',
      name: 'Boundary Start Concert',
      venue: 'Clock Arena',
      category: 'concert',
      dateTime: future2Hours,
      price: '50',
      seats: '15',
    });
    await expect(page.getByText('Boundary Start Concert')).toBeVisible();

    // Verify summary cards and table screenshot before switching to Administrators tab
    const summaryRegion = page.getByRole('region', { name: /inventory summary/i });
    await expect(summaryRegion.getByText('3', { exact: true }).first()).toBeVisible();
    await expect(summaryRegion.getByText('25', { exact: true })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05-admin-console.png') });

    // Switch to Administrators sidebar tab to create second admin
    await page
      .getByRole('complementary', { name: /admin sidebar/i })
      .getByRole('button', { name: /administrators/i })
      .click();
    await page.getByLabel(/admin full name/i).fill('Priya Nair');
    await page.getByLabel(/admin email/i).fill('priya@e2e.local');
    await page.getByLabel(/admin password/i).fill('AdminPass@2027');
    await page.getByRole('button', { name: /create admin/i }).click();
    await expect(
      page
        .getByRole('region', { name: /admin console/i })
        .getByRole('status')
    ).toContainText(/admin account created for priya@e2e\.local/i);

    await page.getByRole('button', { name: /account menu/i }).click();
    await page.getByRole('menuitem', { name: /sign out/i }).click();

    // Verify newly created admin can sign in and access Admin Console
    await page.getByLabel(/email/i).fill('priya@e2e.local');
    await page.getByLabel(/^password$/i).fill('AdminPass@2027');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('button', { name: /admin console/i })).toBeVisible();
    await page.getByRole('button', { name: /account menu/i }).click();
    await page.getByRole('menuitem', { name: /sign out/i }).click();

    // 3. Regular user logs in, verifies sold-out button is disabled, searches, and books 2 tickets
    await page.getByLabel(/email/i).fill('maya@example.com');
    await page.getByLabel(/^password$/i).fill('Password123!');
    await page.getByRole('button', { name: /sign in/i }).click();

    // Direct navigation to /admin by non-admin must redirect away and keep Admin UI hidden
    await expect(page.getByRole('heading', { name: /explore upcoming events/i })).toBeVisible();
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: /admin console/i })).toHaveCount(0);

    const allEventsGrid = page.getByRole('region', { name: /all upcoming events/i });
    await expect(allEventsGrid.getByText('Midnight Jazz Showcase')).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-events-dashboard.png') });

    const soldOutButton = allEventsGrid.getByRole('button', {
      name: /sold out gala.*sold out/i,
    });
    await expect(soldOutButton).toBeDisabled();
    await expect(soldOutButton).toHaveAttribute('title', 'Sold out');

    // Search for Midnight Jazz Showcase via floating search card -> /results?name=...&category=concert
    await page.getByLabel(/^what$/i).fill('Midnight Jazz');
    await page.getByRole('button', { name: /^concert$/i }).click();
    await page.getByRole('button', { name: /search events/i }).click();

    await expect(page).toHaveURL(/\/results\?.*name=Midnight\+Jazz.*category=concert/);
    await expect(page.getByRole('heading', { name: /search results/i })).toBeVisible();
    await expect(
      page.getByRole('region', { name: /all upcoming events/i }).getByText('Midnight Jazz Showcase')
    ).toBeVisible();
    await expect(page.getByText('Sold Out Gala')).toHaveCount(0);

    // Open booking modal, increment to 2 tickets, verify live price, confirm booking
    await page
      .getByRole('button', { name: /book tickets for midnight jazz showcase/i })
      .click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /increase tickets/i }).click();
    await expect(page.getByText('₹150.00')).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-booking-modal.png') });

    await page.getByRole('button', { name: /confirm booking/i }).click();
    await expect(page.getByText(/successfully booked 2 ticket\(s\)/i)).toBeVisible();
    await expect(page.getByText('8 seats available')).toBeVisible();

    // 4. User navigates to My Bookings and cancels the booking -> seats return to 10
    await page.getByRole('button', { name: /my bookings/i }).click();
    await expect(page.getByRole('heading', { name: /my bookings/i })).toBeVisible();
    await expect(page.getByText('Midnight Jazz Showcase')).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04-my-bookings.png') });

    await page.getByRole('button', { name: /cancel booking/i }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expect(
      page.getByRole('alertdialog').getByText(/returned to the event's available seats/i)
    ).toBeVisible();
    await page.getByRole('button', { name: /confirm cancel/i }).click();

    await page.getByRole('tab', { name: /cancelled/i }).click();
    await expect(
      page.getByRole('tabpanel').getByText('cancelled', { exact: true })
    ).toBeVisible();

    // Sign out, visit protected /bookings route unauthenticated -> redirect back after sign in
    await page.getByRole('button', { name: /account menu/i }).click();
    await page.getByRole('menuitem', { name: /sign out/i }).click();
    await page.goto('/bookings');
    await expect(page).toHaveURL(/\/login\?redirect=%2Fbookings/);
    await expect(page.getByText(/sign in to continue to/i)).toBeVisible();

    await page.getByLabel(/email/i).fill('maya@example.com');
    await page.getByLabel(/^password$/i).fill('Password123!');
    await page.getByRole('button', { name: /show password/i }).click();
    await expect(page.getByLabel(/^password$/i)).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/bookings$/);
    await expect(page.getByRole('heading', { name: /my bookings/i })).toBeVisible();

    await page.getByRole('button', { name: /upcoming events/i }).click();
    await expect(page.getByText('10 seats available')).toBeVisible();

    // 5. Past event button disabled: advance browser clock 3h past Boundary Start Concert's +2h time
    await page.clock.setFixedTime(new Date(Date.now() + 3 * 60 * 60 * 1000));
    await page.reload();
    const pastEventBtn = page
      .getByRole('region', { name: /all upcoming events/i })
      .getByRole('button', {
        name: /boundary start concert.*event has started/i,
      });
    await expect(pastEventBtn).toBeDisabled();
    await expect(pastEventBtn).toHaveAttribute('title', 'Event has started');
  });
});
