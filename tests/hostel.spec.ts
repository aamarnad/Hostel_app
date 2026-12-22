import { test, expect, Page } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HOSTEL_URL = `file:///${path.resolve(__dirname, '..', 'hostel.html').replace(/\\/g, '/')}`;

async function clearStorageAndGo(page: Page) {
  await page.goto(HOSTEL_URL);
  await page.evaluate(() => localStorage.clear());
  await page.goto(HOSTEL_URL);
}

async function waitForApp(page: Page) {
  await page.waitForSelector('text=Total Pending Rent', { timeout: 15000 });
}

async function skipSplash(page: Page) {
  await clearStorageAndGo(page);
  await waitForApp(page);
}

async function addTestTenant(page: Page, tenant: {
  name: string; phone: string; address: string; id_proof: string;
  room?: string; monthly_rent?: string;
}) {
  const plusButton = page.locator('nav button.bg-rose-600');
  await plusButton.click();
  await expect(page.locator('text=New Tenant')).toBeVisible();

  const form = page.locator('form');
  const textInputs = form.locator('input[type="text"]');
  await textInputs.first().fill(tenant.name);

  const telInputs = form.locator('input[type="tel"]');
  await telInputs.first().fill(tenant.phone);

  await form.locator('textarea').first().fill(tenant.address);

  const allTextInputs = form.locator('input[type="text"]');
  await allTextInputs.nth(1).fill(tenant.id_proof);

  if (tenant.room) {
    await form.locator('select').first().selectOption({ label: `Room ${tenant.room}` });
  }
  if (tenant.monthly_rent) {
    await form.locator('input[type="number"]').first().fill(tenant.monthly_rent);
  }
  await page.click('text=Confirm Registration');
  await expect(page.locator('text=Tenant registered successfully')).toBeVisible({ timeout: 5000 });
}


// ═══════════════════════════════════════════════════════════════════════
// 1. APPLICATION LOADING & SPLASH SCREEN
// ═══════════════════════════════════════════════════════════════════════
test.describe('1. Application Loading & Splash Screen', () => {

  test('TC-1.1: App loads without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.goto(HOSTEL_URL);
    await page.waitForTimeout(3000);
    expect(errors).toHaveLength(0);
  });

  test('TC-1.2: Splash screen appears on initial load', async ({ page }) => {
    await clearStorageAndGo(page);
    const splashText = page.locator('text=Girls Hostel').first();
    await expect(splashText).toBeVisible({ timeout: 2000 });
  });

  test('TC-1.3: Splash screen disappears and dashboard loads', async ({ page }) => {
    await skipSplash(page);
    await expect(page.locator('text=Total Pending Rent')).toBeVisible();
  });

  test('TC-1.4: localStorage is initialized with 25 rooms', async ({ page }) => {
    await skipSplash(page);
    const roomCount = await page.evaluate(() => {
      const rooms = JSON.parse(localStorage.getItem('hostel_rooms') || '[]');
      return rooms.length;
    });
    expect(roomCount).toBe(25);
  });

  test('TC-1.5: Page title is correct', async ({ page }) => {
    await page.goto(HOSTEL_URL);
    await expect(page).toHaveTitle(/Hostel Manager/i);
  });
});


// ═══════════════════════════════════════════════════════════════════════
// 2. DASHBOARD UI & FUNCTIONALITY
// ═══════════════════════════════════════════════════════════════════════
test.describe('2. Dashboard', () => {

  test.beforeEach(async ({ page }) => {
    await skipSplash(page);
  });

  test('TC-2.1: Pending rent card is displayed', async ({ page }) => {
    await expect(page.locator('text=Total Pending Rent')).toBeVisible();
  });

  test('TC-2.2: Occupancy stats card shows 0/100 initially', async ({ page }) => {
    await expect(page.locator('text=Occupancy')).toBeVisible();
    await expect(page.locator('text=/0\\/100/')).toBeVisible();
  });

  test('TC-2.3: Monthly Revenue card is displayed', async ({ page }) => {
    await expect(page.locator('text=Monthly Rev.')).toBeVisible();
  });

  test('TC-2.4: Quick Actions section is visible with 4 buttons', async ({ page }) => {
    await expect(page.locator('text=Quick Actions')).toBeVisible();
    for (const label of ['Add', 'Rooms', 'Expenses', 'Reports']) {
      await expect(page.locator(`text=${label}`).first()).toBeVisible();
    }
  });

  test('TC-2.5: Revenue chart (Last 6 Months) is visible', async ({ page }) => {
    await expect(page.locator('text=Revenue (Last 6 Months)')).toBeVisible();
  });

  test('TC-2.6: Monthly Tracker section is visible', async ({ page }) => {
    await expect(page.locator('text=Monthly Tracker')).toBeVisible();
  });

  test('TC-2.7: "View Defaulters" button navigates to alerts', async ({ page }) => {
    await page.click('text=View Defaulters');
    await expect(page.locator('text=Alerts & Actions')).toBeVisible();
  });

  test('TC-2.8: Quick Action "Add" navigates to new tenant form', async ({ page }) => {
    await page.locator('.grid.grid-cols-4 button').first().click();
    await expect(page.locator('text=New Tenant')).toBeVisible();
  });

  test('TC-2.9: Quick Action "Rooms" navigates to room map', async ({ page }) => {
    await page.locator('.grid.grid-cols-4 button').nth(1).click();
    await expect(page.locator('text=Room Map')).toBeVisible();
  });

  test('TC-2.10: Quick Action "Reports" navigates to reports', async ({ page }) => {
    await page.locator('.grid.grid-cols-4 button').nth(3).click();
    await expect(page.locator('text=Monthly Reports')).toBeVisible();
  });

  test('TC-2.11: Profit/Loss summary card is displayed', async ({ page }) => {
    await expect(page.locator('text=/Profit|Loss/')).toBeVisible();
  });
});


// ═══════════════════════════════════════════════════════════════════════
// 3. NAVIGATION & ROUTING
// ═══════════════════════════════════════════════════════════════════════
test.describe('3. Navigation', () => {

  test.beforeEach(async ({ page }) => {
    await skipSplash(page);
  });

  test('TC-3.1: Bottom nav has Home, Rooms, Tenants, Settings buttons', async ({ page }) => {
    for (const label of ['Home', 'Rooms', 'Tenants', 'Settings']) {
      await expect(page.locator(`nav >> text=${label}`)).toBeVisible();
    }
  });

  test('TC-3.2: Navigate to Rooms via bottom nav', async ({ page }) => {
    await page.locator('nav >> text=Rooms').click();
    await expect(page.locator('text=Room Map')).toBeVisible();
  });

  test('TC-3.3: Navigate to Tenants via bottom nav', async ({ page }) => {
    await page.locator('nav >> text=Tenants').click();
    await expect(page.locator('h2:has-text("Tenants")')).toBeVisible();
  });

  test('TC-3.4: Navigate to Settings via bottom nav', async ({ page }) => {
    await page.locator('nav button:has-text("Settings")').click();
    await expect(page.locator('h2:has-text("Settings")')).toBeVisible();
  });

  test('TC-3.5: Navigate to Add Tenant via plus button in nav', async ({ page }) => {
    await page.locator('nav button.bg-rose-600').click();
    await expect(page.locator('text=New Tenant')).toBeVisible();
  });

  test('TC-3.6: Back button returns to previous view', async ({ page }) => {
    await page.locator('nav >> text=Rooms').click();
    await expect(page.locator('text=Room Map')).toBeVisible();
    await page.locator('button:has-text("")').locator('svg').first().click();
    await expect(page.locator('text=Total Pending Rent')).toBeVisible();
  });

  test('TC-3.7: Home button in nav returns to dashboard', async ({ page }) => {
    await page.locator('nav >> text=Rooms').click();
    await page.locator('nav >> text=Home').click();
    await expect(page.locator('text=Total Pending Rent')).toBeVisible();
  });

  test('TC-3.8: Chat icon in header opens chat view', async ({ page }) => {
    await page.locator('header button').first().click();
    await expect(page.locator('text=Hostel Assistant')).toBeVisible();
  });
});


// ═══════════════════════════════════════════════════════════════════════
// 4. ROOM MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════
test.describe('4. Room Management', () => {

  test.beforeEach(async ({ page }) => {
    await skipSplash(page);
  });

  test('TC-4.1: Room Map displays all 25 rooms', async ({ page }) => {
    await page.locator('nav >> text=Rooms').click();
    await expect(page.locator('text=Room Map')).toBeVisible();
    const roomButtons = page.locator('.grid.grid-cols-3 button');
    const count = await roomButtons.count();
    expect(count).toBe(25);
  });

  test('TC-4.2: All rooms show 0/4 Filled initially', async ({ page }) => {
    await page.locator('nav >> text=Rooms').click();
    const emptyRooms = page.locator('text=0/4 Filled');
    const count = await emptyRooms.count();
    expect(count).toBe(25);
  });

  test('TC-4.3: Clicking a room opens the room detail modal', async ({ page }) => {
    await page.locator('nav >> text=Rooms').click();
    await page.locator('.grid.grid-cols-3 button').first().click();
    await expect(page.locator('text=4 Beds Total')).toBeVisible();
    await expect(page.locator('text=Empty Bed').first()).toBeVisible();
  });

  test('TC-4.4: Room modal shows "Book" button for empty beds', async ({ page }) => {
    await page.locator('nav >> text=Rooms').click();
    await page.locator('.grid.grid-cols-3 button').first().click();
    const bookButtons = page.locator('button:has-text("Book")');
    const count = await bookButtons.count();
    expect(count).toBe(4);
  });

  test('TC-4.5: Closing room modal dismisses it', async ({ page }) => {
    await page.locator('nav >> text=Rooms').click();
    await page.locator('.grid.grid-cols-3 button').first().click();
    await expect(page.locator('text=4 Beds Total')).toBeVisible();
    // Click the X close button in the modal header
    await page.locator('.fixed button:has(svg)').first().click();
    await expect(page.locator('text=4 Beds Total')).not.toBeVisible({ timeout: 3000 });
  });

  test('TC-4.6: "Edit Rooms" link navigates to Manage Rooms', async ({ page }) => {
    await page.locator('nav >> text=Rooms').click();
    await page.click('text=Edit Rooms');
    await expect(page.locator('text=Manage Rooms')).toBeVisible();
  });

  test('TC-4.7: Add a new room from Manage Rooms', async ({ page }) => {
    await page.locator('nav >> text=Rooms').click();
    await page.click('text=Edit Rooms');
    const form = page.locator('form');
    await form.locator('input[type="text"]').fill('26');
    await form.locator('input[type="number"]').fill('6');
    await form.locator('button[type="submit"]').click();
    await expect(page.locator('text=Room added successfully')).toBeVisible();
    await expect(page.locator('text=Room 26')).toBeVisible();
  });

  test('TC-4.8: Cannot add duplicate room number', async ({ page }) => {
    await page.locator('nav >> text=Rooms').click();
    await page.click('text=Edit Rooms');
    const form = page.locator('form');
    await form.locator('input[type="text"]').fill('1');
    await form.locator('button[type="submit"]').click();
    await expect(page.locator('text=Room already exists')).toBeVisible();
  });

  test('TC-4.9: Increase bed count for a room', async ({ page }) => {
    await page.locator('nav >> text=Rooms').click();
    await page.click('text=Edit Rooms');
    // Find the first room card and click the + button inside its bed count area
    const firstRoomCard = page.locator('.space-y-2 > div').first();
    const plusBtn = firstRoomCard.locator('button:has-text("+")');
    await plusBtn.click();
    await expect(page.locator('text=Bed added')).toBeVisible();
  });

  test('TC-4.10: Delete an empty room', async ({ page }) => {
    await page.locator('nav >> text=Rooms').click();
    await page.click('text=Edit Rooms');
    // Add a temporary room first
    const form = page.locator('form');
    await form.locator('input[type="text"]').fill('99');
    await form.locator('button[type="submit"]').click();
    await expect(page.locator('text=Room added successfully')).toBeVisible();
    // Find Room 99's delete button
    const room99Card = page.locator('div:has(h4:has-text("Room 99"))').first();
    await room99Card.locator('button.text-rose-500').click();
    await page.click('text=Confirm');
    await expect(page.locator('text=Room deleted')).toBeVisible();
  });
});


// ═══════════════════════════════════════════════════════════════════════
// 5. TENANT MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════
test.describe('5. Tenant Management', () => {

  test.beforeEach(async ({ page }) => {
    await skipSplash(page);
  });

  test('TC-5.1: Add Tenant form shows all required fields', async ({ page }) => {
    await page.locator('nav button.bg-rose-600').click();
    await expect(page.locator('text=New Tenant')).toBeVisible();
    const form = page.locator('form');
    // Check that form inputs are present
    const textInputCount = await form.locator('input[type="text"]').count();
    const telInputCount = await form.locator('input[type="tel"]').count();
    const dateInputCount = await form.locator('input[type="date"]').count();
    const textareaCount = await form.locator('textarea').count();
    const selectCount = await form.locator('select').count();
    expect(textInputCount).toBeGreaterThanOrEqual(2); // Name, ID proof
    expect(telInputCount).toBeGreaterThanOrEqual(1); // Phone
    expect(dateInputCount).toBeGreaterThanOrEqual(1); // Joining date
    expect(textareaCount).toBeGreaterThanOrEqual(1); // Address
    expect(selectCount).toBeGreaterThanOrEqual(2); // Room, Bed
  });

  test('TC-5.2: Form validation - cannot submit empty form', async ({ page }) => {
    await page.locator('nav button.bg-rose-600').click();
    const form = page.locator('form');
    await form.locator('input[type="text"]').first().fill('');
    await page.click('text=Confirm Registration');
    await expect(page.locator('text=New Tenant')).toBeVisible();
  });

  test('TC-5.3: Successfully register a new tenant', async ({ page }) => {
    await addTestTenant(page, {
      name: 'Priya Sharma',
      phone: '9876543210',
      address: '123 Test Street, City',
      id_proof: 'AADHAAR-1234-5678-9012',
    });
    await expect(page.locator('text=Total Pending Rent')).toBeVisible();
  });

  test('TC-5.4: New tenant appears in tenant list', async ({ page }) => {
    await addTestTenant(page, {
      name: 'Lakshmi Devi',
      phone: '8765432109',
      address: '456 Main Road, Town',
      id_proof: 'PAN-ABCDE1234F',
    });
    await page.locator('nav >> text=Tenants').click();
    await expect(page.locator('text=Lakshmi Devi')).toBeVisible();
  });

  test('TC-5.5: Occupancy count updates after adding tenant', async ({ page }) => {
    await addTestTenant(page, {
      name: 'Anita Rao',
      phone: '7654321098',
      address: '789 Park Avenue',
      id_proof: 'DL-KA-12345',
    });
    await expect(page.locator('text=/1\\/100/')).toBeVisible();
  });

  test('TC-5.6: Search tenant by name', async ({ page }) => {
    await addTestTenant(page, {
      name: 'Meera Patel',
      phone: '6543210987',
      address: '101 River Road',
      id_proof: 'PASSPORT-J1234567',
    });
    await page.locator('nav >> text=Tenants').click();
    await page.fill('input[placeholder*="Search"]', 'Meera');
    await expect(page.locator('text=Meera Patel')).toBeVisible();
  });

  test('TC-5.7: Search tenant by phone number', async ({ page }) => {
    await addTestTenant(page, {
      name: 'Divya Kumar',
      phone: '5432109876',
      address: '202 Lake View',
      id_proof: 'VOTER-ABCD123',
    });
    await page.locator('nav >> text=Tenants').click();
    await page.fill('input[placeholder*="Search"]', '5432109876');
    await expect(page.locator('text=Divya Kumar')).toBeVisible();
  });

  test('TC-5.8: Search tenant by room number', async ({ page }) => {
    await addTestTenant(page, {
      name: 'Sita Ram',
      phone: '4321098765',
      address: '303 Hill Station',
      id_proof: 'AADHAAR-9999-8888-7777',
      room: '5',
    });
    await page.locator('nav >> text=Tenants').click();
    await page.fill('input[placeholder*="Search"]', '5');
    await expect(page.locator('text=Sita Ram')).toBeVisible();
  });

  test('TC-5.9: Search with no results shows empty state', async ({ page }) => {
    await page.locator('nav >> text=Tenants').click();
    await page.fill('input[placeholder*="Search"]', 'NONEXISTENTPERSON');
    await expect(page.locator('text=No results for')).toBeVisible();
  });

  test('TC-5.10: Tenant card shows room, phone, and payment status', async ({ page }) => {
    await addTestTenant(page, {
      name: 'Deepa Nair',
      phone: '3210987654',
      address: '404 Garden Street',
      id_proof: 'DL-TN-99999',
    });
    await page.locator('nav >> text=Tenants').click();
    await expect(page.locator('text=Deepa Nair')).toBeVisible();
    await expect(page.locator('text=3210987654')).toBeVisible();
    await expect(page.locator('text=/Due|Paid/')).toBeVisible();
  });

  test('TC-5.11: Click tenant card navigates to tenant details', async ({ page }) => {
    await addTestTenant(page, {
      name: 'Radha Singh',
      phone: '2109876543',
      address: '505 Temple Road',
      id_proof: 'PAN-FGHIJ5678K',
    });
    await page.locator('nav >> text=Tenants').click();
    await page.click('text=Radha Singh');
    await expect(page.locator('text=Tenant Profile')).toBeVisible();
    await expect(page.locator('h3:has-text("Radha Singh")')).toBeVisible();
  });

  test('TC-5.12: Tenant detail page shows profile info and rent progress', async ({ page }) => {
    await addTestTenant(page, {
      name: 'Kavita Joshi',
      phone: '1098765432',
      address: '606 Mountain View',
      id_proof: 'AADHAAR-1111-2222-3333',
    });
    await page.locator('nav >> text=Tenants').click();
    await page.click('text=Kavita Joshi');
    await expect(page.locator('text=Tenant Profile')).toBeVisible();
    await expect(page.locator('text=Kavita Joshi')).toBeVisible();
    await expect(page.locator('text=1098765432')).toBeVisible();
    await expect(page.locator('text=Rent Progress')).toBeVisible();
    await expect(page.locator('button:has-text("Add Payment")')).toBeVisible();
  });

  test('TC-5.13: Edit tenant via "Edit / Move" button', async ({ page }) => {
    await addTestTenant(page, {
      name: 'Sunita Reddy',
      phone: '0987654321',
      address: '707 Beach Road',
      id_proof: 'DL-AP-11111',
    });
    await page.locator('nav >> text=Tenants').click();
    await page.click('text=Sunita Reddy');
    await page.click('text=Edit / Move');
    await expect(page.locator('text=Edit Tenant')).toBeVisible();
    await expect(page.locator('text=Update Tenant')).toBeVisible();
  });

  test('TC-5.14: Checkout tenant removes from active list', async ({ page }) => {
    await addTestTenant(page, {
      name: 'Gita Verma',
      phone: '9998887776',
      address: '808 River Bank',
      id_proof: 'PASSPORT-Z9876543',
    });
    await page.locator('nav >> text=Tenants').click();
    await page.click('text=Gita Verma');
    await expect(page.locator('text=Tenant Profile')).toBeVisible();
    // The checkout button is the trash icon next to "Edit / Move"
    const actionButtons = page.locator('button.rounded-full.bg-rose-50.text-rose-600');
    await actionButtons.last().click();
    await expect(page.locator('text=Checkout Tenant')).toBeVisible();
    await page.locator('button:has-text("Confirm")').click();
    await expect(page.locator('text=Tenant checked out')).toBeVisible();
  });

  test('TC-5.15: Empty tenants list shows call to action', async ({ page }) => {
    await page.locator('nav >> text=Tenants').click();
    await expect(page.locator('text=No tenants registered yet')).toBeVisible();
  });

  test('TC-5.16: Occupied beds are excluded from bed dropdown', async ({ page }) => {
    await addTestTenant(page, {
      name: 'First Tenant',
      phone: '1111111111',
      address: 'Address 1',
      id_proof: 'ID-1',
      room: '1',
    });
    await page.locator('nav button.bg-rose-600').click();
    const form = page.locator('form');
    await form.locator('select').first().selectOption({ label: 'Room 1' });
    await page.waitForTimeout(300);
    const bedOptions = await form.locator('select').nth(1).locator('option').allTextContents();
    expect(bedOptions.length).toBeLessThan(4);
  });
});


// ═══════════════════════════════════════════════════════════════════════
// 6. PAYMENT MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════
test.describe('6. Payment Management', () => {

  test.beforeEach(async ({ page }) => {
    await skipSplash(page);
    await addTestTenant(page, {
      name: 'Payment Test User',
      phone: '9999999999',
      address: 'Payment Test Address',
      id_proof: 'PAY-TEST-ID',
    });
    await page.locator('nav >> text=Tenants').click();
    await page.click('text=Payment Test User');
    await expect(page.locator('text=Tenant Profile')).toBeVisible();
  });

  test('TC-6.1: "Add Payment" button opens payment modal', async ({ page }) => {
    await page.click('button:has-text("Add Payment")');
    await expect(page.locator('text=Record Payment')).toBeVisible();
  });

  test('TC-6.2: Payment modal has all required fields', async ({ page }) => {
    await page.click('button:has-text("Add Payment")');
    const modal = page.locator('.fixed');
    const numberInputs = await modal.locator('input[type="number"]').count();
    const monthInputs = await modal.locator('input[type="month"]').count();
    const dateInputs = await modal.locator('input[type="date"]').count();
    const selects = await modal.locator('select').count();
    expect(numberInputs).toBeGreaterThanOrEqual(2);
    expect(monthInputs).toBeGreaterThanOrEqual(1);
    expect(dateInputs).toBeGreaterThanOrEqual(1);
    expect(selects).toBeGreaterThanOrEqual(1);
  });

  test('TC-6.3: Payment method dropdown has Cash, UPI, Bank', async ({ page }) => {
    await page.click('button:has-text("Add Payment")');
    const options = await page.locator('select:has(option[value="cash"])').locator('option').allTextContents();
    expect(options).toContain('Cash');
    expect(options).toContain('UPI');
    expect(options).toContain('Bank');
  });

  test('TC-6.4: Cannot submit payment with 0 amount', async ({ page }) => {
    await page.click('button:has-text("Add Payment")');
    const modal = page.locator('.fixed .bg-white');
    await modal.locator('input[type="number"]').first().fill('5000');
    await modal.locator('input[type="number"]').nth(1).fill('0');
    await page.click('text=Save Payment');
    await expect(page.locator('text=Enter a valid amount')).toBeVisible();
  });

  test('TC-6.5: Record a valid payment', async ({ page }) => {
    await page.click('button:has-text("Add Payment")');
    const modal = page.locator('.fixed .bg-white');
    await modal.locator('input[type="number"]').first().fill('5000');
    await modal.locator('input[type="number"]').nth(1).fill('3000');
    await page.click('text=Save Payment');
    await expect(page.locator('text=Payment recorded')).toBeVisible();
  });

  test('TC-6.6: Payment appears in payment history', async ({ page }) => {
    await page.click('button:has-text("Add Payment")');
    const modal = page.locator('.fixed .bg-white');
    await modal.locator('input[type="number"]').first().fill('5000');
    await modal.locator('input[type="number"]').nth(1).fill('2500');
    await page.click('text=Save Payment');
    await expect(page.locator('text=Payment recorded')).toBeVisible();
    await expect(page.locator('text=Payment History')).toBeVisible();
  });

  test('TC-6.7: Rent progress bar updates after payment', async ({ page }) => {
    await page.click('button:has-text("Add Payment")');
    const modal = page.locator('.fixed .bg-white');
    await modal.locator('input[type="number"]').first().fill('5000');
    await modal.locator('input[type="number"]').nth(1).fill('5000');
    await page.click('text=Save Payment');
    await expect(page.locator('text=Payment recorded')).toBeVisible();
    await expect(page.locator('text=₹5000')).toBeVisible();
  });

  test('TC-6.8: Edit existing payment', async ({ page }) => {
    await page.click('button:has-text("Add Payment")');
    const modal = page.locator('.fixed .bg-white');
    await modal.locator('input[type="number"]').first().fill('5000');
    await modal.locator('input[type="number"]').nth(1).fill('2000');
    await page.click('text=Save Payment');
    await expect(page.locator('text=Payment recorded')).toBeVisible();
    await page.locator('button:has-text("Edit")').first().click();
    await expect(page.locator('text=Edit Payment')).toBeVisible();
  });

  test('TC-6.9: Delete payment with confirmation', async ({ page }) => {
    await page.click('button:has-text("Add Payment")');
    const modal = page.locator('.fixed .bg-white');
    await modal.locator('input[type="number"]').first().fill('5000');
    await modal.locator('input[type="number"]').nth(1).fill('1000');
    await page.click('text=Save Payment');
    await expect(page.locator('text=Payment recorded')).toBeVisible();
    await page.locator('button:has-text("Delete")').first().click();
    await expect(page.locator('text=Delete Payment')).toBeVisible();
    await page.locator('button:has-text("Confirm")').click();
    await expect(page.locator('text=Payment deleted')).toBeVisible();
  });

  test('TC-6.10: "No payments recorded yet" shown for new tenant', async ({ page }) => {
    await expect(page.locator('text=No payments recorded yet')).toBeVisible();
  });

  test('TC-6.11: Month-wise ledger displays after payment', async ({ page }) => {
    await page.click('button:has-text("Add Payment")');
    const modal = page.locator('.fixed .bg-white');
    await modal.locator('input[type="number"]').first().fill('5000');
    await modal.locator('input[type="number"]').nth(1).fill('5000');
    await page.click('text=Save Payment');
    await expect(page.locator('text=Payment recorded')).toBeVisible();
    await expect(page.locator('text=Month-wise Ledger')).toBeVisible();
  });
});


// ═══════════════════════════════════════════════════════════════════════
// 7. EXPENSE MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════
test.describe('7. Expenses', () => {

  test.beforeEach(async ({ page }) => {
    await skipSplash(page);
    await page.locator('.grid.grid-cols-4 button').nth(2).click();
    await expect(page.locator('h2:has-text("Expenses")')).toBeVisible();
  });

  test('TC-7.1: Expenses page loads correctly', async ({ page }) => {
    await expect(page.locator('h2:has-text("Expenses")')).toBeVisible();
  });

  test('TC-7.2: "Add" button toggles expense form', async ({ page }) => {
    await page.locator('button:has-text("Add")').last().click();
    await expect(page.locator('select:has(option[value="Electricity"])')).toBeVisible();
  });

  test('TC-7.3: Expense form has all categories', async ({ page }) => {
    await page.locator('button:has-text("Add")').last().click();
    const options = await page.locator('select:has(option[value="Electricity"])').locator('option').allTextContents();
    for (const cat of ['Electricity', 'Water', 'Maintenance', 'Groceries', 'Staff Salary', 'Building Rent', 'Internet', 'Cleaning', 'Other']) {
      expect(options).toContain(cat);
    }
  });

  test('TC-7.4: Add an expense entry', async ({ page }) => {
    await page.locator('button:has-text("Add")').last().click();
    await page.locator('select:has(option[value="Electricity"])').selectOption('Electricity');
    await page.locator('input[type="number"]').fill('2500');
    await page.click('text=Save Expense');
    await expect(page.locator('text=Expense added')).toBeVisible();
  });

  test('TC-7.5: Expense with "Other" requires custom name', async ({ page }) => {
    await page.locator('button:has-text("Add")').last().click();
    await page.locator('select:has(option[value="Electricity"])').selectOption('Other');
    await page.locator('input[type="number"]').fill('500');
    await page.click('text=Save Expense');
    await expect(page.locator('text=Enter expense name for Other')).toBeVisible();
  });

  test('TC-7.6: Add "Other" expense with custom name', async ({ page }) => {
    await page.locator('button:has-text("Add")').last().click();
    await page.locator('select:has(option[value="Electricity"])').selectOption('Other');
    await page.locator('input[type="text"][required]').fill('Pest Control');
    await page.locator('input[type="number"]').fill('1500');
    await page.click('text=Save Expense');
    await expect(page.locator('text=Expense added')).toBeVisible();
    await expect(page.locator('text=Pest Control')).toBeVisible();
  });

  test('TC-7.7: Delete an expense', async ({ page }) => {
    await page.locator('button:has-text("Add")').last().click();
    await page.locator('select:has(option[value="Electricity"])').selectOption('Internet');
    await page.locator('input[type="number"]').fill('999');
    await page.click('text=Save Expense');
    await expect(page.locator('text=Expense added')).toBeVisible();
    // Click trash icon on the expense card
    const expenseCard = page.locator('div:has-text("Internet")').filter({ hasText: '₹999' }).first();
    await expenseCard.locator('button').last().click();
    await page.locator('button:has-text("Confirm")').click();
    await expect(page.locator('text=Deleted')).toBeVisible();
  });

  test('TC-7.8: Empty expenses shows "No expenses" message', async ({ page }) => {
    await expect(page.locator('text=No expenses for')).toBeVisible();
  });

  test('TC-7.9: Cannot submit expense with zero amount', async ({ page }) => {
    await page.locator('button:has-text("Add")').last().click();
    await page.locator('input[type="number"]').fill('0');
    await page.click('text=Save Expense');
    await expect(page.locator('text=Enter a valid amount')).toBeVisible();
  });
});


// ═══════════════════════════════════════════════════════════════════════
// 8. REPORTS
// ═══════════════════════════════════════════════════════════════════════
test.describe('8. Reports', () => {

  test.beforeEach(async ({ page }) => {
    await skipSplash(page);
  });

  test('TC-8.1: Reports page has Export Excel and Export PDF buttons', async ({ page }) => {
    await page.locator('.grid.grid-cols-4 button').nth(3).click();
    await expect(page.locator('text=Monthly Reports')).toBeVisible();
    await expect(page.locator('text=Export Excel')).toBeVisible();
    await expect(page.locator('text=Export PDF')).toBeVisible();
  });

  test('TC-8.2: Payment Summary section is visible', async ({ page }) => {
    await page.locator('.grid.grid-cols-4 button').nth(3).click();
    await expect(page.locator('text=Payment Summary')).toBeVisible();
  });

  test('TC-8.3: Reports show "No active tenants" when empty', async ({ page }) => {
    await page.locator('.grid.grid-cols-4 button').nth(3).click();
    await expect(page.locator('text=No active tenants found')).toBeVisible();
  });

  test('TC-8.4: Reports show tenant data after adding one', async ({ page }) => {
    await addTestTenant(page, {
      name: 'Report Tenant',
      phone: '1112223334',
      address: 'Report Address',
      id_proof: 'RPT-ID',
    });
    await page.locator('.grid.grid-cols-4 button').nth(3).click();
    await expect(page.locator('text=Report Tenant')).toBeVisible();
  });
});


// ═══════════════════════════════════════════════════════════════════════
// 9. ALERTS & ACTIONS
// ═══════════════════════════════════════════════════════════════════════
test.describe('9. Alerts & Actions', () => {

  test.beforeEach(async ({ page }) => {
    await skipSplash(page);
  });

  test('TC-9.1: Alerts page shows monthly billing section', async ({ page }) => {
    await page.click('text=View Defaulters');
    await expect(page.locator('text=Alerts & Actions')).toBeVisible();
    await expect(page.locator('text=Monthly Billing')).toBeVisible();
  });

  test('TC-9.2: Generate Rent Manually button is visible', async ({ page }) => {
    await page.click('text=View Defaulters');
    await expect(page.locator('text=Generate Rent Manually')).toBeVisible();
  });

  test('TC-9.3: Generate rent shows confirmation dialog', async ({ page }) => {
    await page.click('text=View Defaulters');
    await page.click('text=Generate Rent Manually');
    await expect(page.locator('text=Generate Monthly Rent')).toBeVisible();
    await expect(page.locator('button:has-text("Confirm")')).toBeVisible();
  });

  test('TC-9.4: Overdue Rent section is visible', async ({ page }) => {
    await page.click('text=View Defaulters');
    await expect(page.locator('text=Overdue Rent')).toBeVisible();
  });

  test('TC-9.5: "No pending payments" shown when all paid', async ({ page }) => {
    await page.click('text=View Defaulters');
    await expect(page.locator('text=No pending payments!')).toBeVisible();
  });

  test('TC-9.6: Overdue tenant appears after generating extra rent', async ({ page }) => {
    await addTestTenant(page, {
      name: 'Overdue Person',
      phone: '7778889990',
      address: 'Overdue Address',
      id_proof: 'OD-ID',
    });
    await page.evaluate(() => {
      const tenants = JSON.parse(localStorage.getItem('hostel_tenants') || '[]');
      tenants.forEach((t: any) => { if (t.status === 'active') t.total_rent += 5000; });
      localStorage.setItem('hostel_tenants', JSON.stringify(tenants));
    });
    await page.goto(HOSTEL_URL);
    await waitForApp(page);
    await page.click('text=View Defaulters');
    await expect(page.locator('text=Overdue Person')).toBeVisible();
  });
});


// ═══════════════════════════════════════════════════════════════════════
// 10. SETTINGS
// ═══════════════════════════════════════════════════════════════════════
test.describe('10. Settings', () => {

  test.beforeEach(async ({ page }) => {
    await skipSplash(page);
    await page.locator('nav button:has-text("Settings")').click();
    await expect(page.locator('h2:has-text("Settings")')).toBeVisible();
  });

  test('TC-10.1: Settings page shows all sections', async ({ page }) => {
    await expect(page.locator('text=Backup & Restore')).toBeVisible();
    await expect(page.locator('text=PIN Lock')).toBeVisible();
    await expect(page.locator('text=Due Date Config')).toBeVisible();
    await expect(page.locator('text=Checkout History')).toBeVisible();
    await expect(page.locator('text=Hostel Branding')).toBeVisible();
  });

  test('TC-10.2: Export and Import Backup buttons are present', async ({ page }) => {
    await expect(page.locator('text=Export Backup')).toBeVisible();
    await expect(page.locator('text=Import Backup')).toBeVisible();
  });

  test('TC-10.3: PIN not set initially shows "Set PIN" button', async ({ page }) => {
    await expect(page.locator('text=No PIN set')).toBeVisible();
    await expect(page.locator('button:has-text("Set PIN")')).toBeVisible();
  });

  test('TC-10.4: Set PIN opens PIN setup modal', async ({ page }) => {
    await page.click('button:has-text("Set PIN")');
    await expect(page.locator('text=Enter New PIN')).toBeVisible();
  });

  test('TC-10.5: Due date config allows setting day 1-28', async ({ page }) => {
    const dueDayInput = page.locator('#dueDayInput');
    await dueDayInput.fill('10');
    await page.locator('button:has-text("Save")').click();
    await expect(page.locator('text=Due day set to 10th')).toBeVisible();
  });

  test('TC-10.6: Due date rejects invalid day > 28', async ({ page }) => {
    const dueDayInput = page.locator('#dueDayInput');
    await dueDayInput.fill('30');
    await page.locator('button:has-text("Save")').click();
    await expect(page.locator('text=Day must be 1-28')).toBeVisible();
  });

  test('TC-10.7: Checkout History link navigates correctly', async ({ page }) => {
    await page.click('text=Checkout History');
    await expect(page.locator('h2:has-text("Checkout History")')).toBeVisible();
    await expect(page.locator('text=No checkout history')).toBeVisible();
  });

  test('TC-10.8: Save branding shows success toast', async ({ page }) => {
    await page.click('text=Save Branding');
    await expect(page.locator('text=Branding updated')).toBeVisible();
  });

  test('TC-10.9: Branding fields are editable', async ({ page }) => {
    const brandingSection = page.locator('div:has(h3:has-text("Hostel Branding"))').last();
    const inputs = brandingSection.locator('input[type="text"]');
    const count = await inputs.count();
    expect(count).toBeGreaterThanOrEqual(5);
  });
});


// ═══════════════════════════════════════════════════════════════════════
// 11. PIN LOCK SCREEN
// ═══════════════════════════════════════════════════════════════════════
test.describe('11. PIN Lock', () => {

  test('TC-11.1: App shows lock screen when PIN is set', async ({ page }) => {
    await page.goto(HOSTEL_URL);
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('hostel_pin', '5678');
      localStorage.setItem('hostel_initialized', 'true');
    });
    await page.goto(HOSTEL_URL);
    await page.waitForTimeout(500);
    await expect(page.locator('text=Enter 4-digit PIN to unlock')).toBeVisible();
  });

  test('TC-11.2: Incorrect PIN shows error', async ({ page }) => {
    await page.goto(HOSTEL_URL);
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('hostel_pin', '5678');
      localStorage.setItem('hostel_initialized', 'true');
    });
    await page.goto(HOSTEL_URL);
    await page.waitForTimeout(500);
    for (const digit of ['1', '1', '1', '1']) {
      await page.locator(`button:has-text("${digit}")`).first().click();
      await page.waitForTimeout(100);
    }
    await expect(page.locator('text=Incorrect PIN')).toBeVisible();
  });

  test('TC-11.3: Correct PIN unlocks the app', async ({ page }) => {
    await page.goto(HOSTEL_URL);
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('hostel_pin', '5678');
      localStorage.setItem('hostel_initialized', 'true');
      const rooms: any[] = [];
      for (let i = 1; i <= 25; i++) rooms.push({ id: i, room_number: i.toString(), capacity: 4 });
      localStorage.setItem('hostel_rooms', JSON.stringify(rooms));
      localStorage.setItem('hostel_rooms_seq', '25');
      localStorage.setItem('hostel_tenants_seq', '0');
      localStorage.setItem('hostel_payments_seq', '0');
    });
    await page.goto(HOSTEL_URL);
    await page.waitForTimeout(500);
    for (const digit of ['5', '6', '7', '8']) {
      await page.locator(`button:has-text("${digit}")`).first().click();
      await page.waitForTimeout(100);
    }
    await waitForApp(page);
    await expect(page.locator('text=Total Pending Rent')).toBeVisible();
  });

  test('TC-11.4: PIN lock screen shows 4 dot indicators', async ({ page }) => {
    await page.goto(HOSTEL_URL);
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('hostel_pin', '9999');
      localStorage.setItem('hostel_initialized', 'true');
    });
    await page.goto(HOSTEL_URL);
    await page.waitForTimeout(500);
    const dots = page.locator('.rounded-full.border-2');
    const count = await dots.count();
    expect(count).toBe(4);
  });
});


// ═══════════════════════════════════════════════════════════════════════
// 12. CHAT ASSISTANT
// ═══════════════════════════════════════════════════════════════════════
test.describe('12. Chat Assistant', () => {

  test.beforeEach(async ({ page }) => {
    await skipSplash(page);
    await page.locator('header button').first().click();
    await expect(page.locator('text=Hostel Assistant')).toBeVisible();
  });

  test('TC-12.1: Chat opens with welcome message', async ({ page }) => {
    await expect(page.locator('text=Hi! How can I help?')).toBeVisible();
  });

  test('TC-12.2: Quick suggestion chips are displayed', async ({ page }) => {
    await expect(page.locator("text=Who hasn't paid this month?")).toBeVisible();
    await expect(page.locator('text=Empty beds available?')).toBeVisible();
  });

  test('TC-12.3: Send a message and receive response', async ({ page }) => {
    const input = page.locator('input[placeholder="Ask a question..."]');
    await input.fill('How many tenants?');
    await input.press('Enter');
    await expect(page.locator('text=/Currently.*active tenant/')).toBeVisible({ timeout: 5000 });
  });

  test('TC-12.4: Chat asks about vacant rooms', async ({ page }) => {
    const input = page.locator('input[placeholder="Ask a question..."]');
    await input.fill('Which rooms have empty beds?');
    await input.press('Enter');
    await expect(page.locator('text=/vacant bed|fully occupied/')).toBeVisible({ timeout: 5000 });
  });

  test('TC-12.5: Chat asks about occupancy', async ({ page }) => {
    const input = page.locator('input[placeholder="Ask a question..."]');
    await input.fill('Occupancy rate?');
    await input.press('Enter');
    await expect(page.locator('text=/Occupancy.*beds/')).toBeVisible({ timeout: 5000 });
  });

  test('TC-12.6: Chat shows help when unrecognized query', async ({ page }) => {
    const input = page.locator('input[placeholder="Ask a question..."]');
    await input.fill('xyzabc random gibberish');
    await input.press('Enter');
    await expect(page.locator('text=I can help you with')).toBeVisible({ timeout: 5000 });
  });

  test('TC-12.7: Follow-up suggestions appear after response', async ({ page }) => {
    const input = page.locator('input[placeholder="Ask a question..."]');
    await input.fill('How many tenants?');
    await input.press('Enter');
    await page.waitForTimeout(500);
    const suggestions = page.locator('button:has-text("?")');
    const count = await suggestions.count();
    expect(count).toBeGreaterThanOrEqual(1);
  });
});


// ═══════════════════════════════════════════════════════════════════════
// 13. CHECKOUT HISTORY
// ═══════════════════════════════════════════════════════════════════════
test.describe('13. Checkout History', () => {

  test('TC-13.1: Checked-out tenant appears in history', async ({ page }) => {
    await skipSplash(page);
    await addTestTenant(page, {
      name: 'History Tenant',
      phone: '5551234567',
      address: 'History Address',
      id_proof: 'HIST-ID',
    });
    await page.locator('nav >> text=Tenants').click();
    await page.click('text=History Tenant');
    const actionButtons = page.locator('button.rounded-full.bg-rose-50.text-rose-600');
    await actionButtons.last().click();
    await page.locator('button:has-text("Confirm")').click();
    await expect(page.locator('text=Tenant checked out')).toBeVisible();
    await page.locator('nav button:has-text("Settings")').click();
    await page.click('text=Checkout History');
    await expect(page.locator('text=History Tenant')).toBeVisible();
  });

  test('TC-13.2: Checkout history detail page works', async ({ page }) => {
    await skipSplash(page);
    await addTestTenant(page, {
      name: 'Detail Hist Tenant',
      phone: '5559876543',
      address: 'Detail History Address',
      id_proof: 'DHIST-ID',
    });
    await page.locator('nav >> text=Tenants').click();
    await page.click('text=Detail Hist Tenant');
    const actionButtons = page.locator('button.rounded-full.bg-rose-50.text-rose-600');
    await actionButtons.last().click();
    await page.locator('button:has-text("Confirm")').click();
    await expect(page.locator('text=Tenant checked out')).toBeVisible();
    await page.locator('nav button:has-text("Settings")').click();
    await page.click('text=Checkout History');
    await page.click('text=Detail Hist Tenant');
    await expect(page.locator('text=Past Tenant')).toBeVisible();
    await expect(page.locator('text=Payment History')).toBeVisible();
  });
});


// ═══════════════════════════════════════════════════════════════════════
// 14. DATABASE / LOCALSTORAGE LAYER
// ═══════════════════════════════════════════════════════════════════════
test.describe('14. Database Layer (localStorage)', () => {

  test.beforeEach(async ({ page }) => {
    await skipSplash(page);
  });

  test('TC-14.1: DB.init creates 25 rooms with capacity 4', async ({ page }) => {
    const rooms = await page.evaluate(() => JSON.parse(localStorage.getItem('hostel_rooms') || '[]'));
    expect(rooms).toHaveLength(25);
    rooms.forEach((r: any) => expect(r.capacity).toBe(4));
  });

  test('TC-14.2: Sequence counters are initialized', async ({ page }) => {
    const roomSeq = await page.evaluate(() => localStorage.getItem('hostel_rooms_seq'));
    const tenantSeq = await page.evaluate(() => localStorage.getItem('hostel_tenants_seq'));
    const paymentSeq = await page.evaluate(() => localStorage.getItem('hostel_payments_seq'));
    expect(roomSeq).toBe('25');
    expect(tenantSeq).toBe('0');
    expect(paymentSeq).toBe('0');
  });

  test('TC-14.3: Adding tenant increments sequence', async ({ page }) => {
    await addTestTenant(page, {
      name: 'Seq Test Tenant',
      phone: '1231231234',
      address: 'Seq Address',
      id_proof: 'SEQ-ID',
    });
    const seq = await page.evaluate(() => localStorage.getItem('hostel_tenants_seq'));
    expect(parseInt(seq!)).toBeGreaterThanOrEqual(1);
  });

  test('TC-14.4: Export backup produces valid JSON with hostel_rooms', async ({ page }) => {
    const backup = await page.evaluate(() => {
      const data: Record<string, string> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)!;
        if (key.startsWith('hostel_')) data[key] = localStorage.getItem(key)!;
      }
      return JSON.stringify(data);
    });
    expect(() => JSON.parse(backup)).not.toThrow();
    const parsed = JSON.parse(backup);
    expect(parsed).toHaveProperty('hostel_rooms');
  });

  test('TC-14.5: Stats calculation is correct', async ({ page }) => {
    const stats = await page.evaluate(() => {
      const tenants = JSON.parse(localStorage.getItem('hostel_tenants') || '[]').filter((t: any) => t.status === 'active');
      const rooms = JSON.parse(localStorage.getItem('hostel_rooms') || '[]');
      return {
        occupancy: tenants.length,
        totalBeds: rooms.reduce((s: number, r: any) => s + (r.capacity || 0), 0),
      };
    });
    expect(stats.occupancy).toBe(0);
    expect(stats.totalBeds).toBe(100);
  });

  test('TC-14.6: Tenant checkout sets status to inactive in DB', async ({ page }) => {
    await addTestTenant(page, {
      name: 'Checkout DB Tenant',
      phone: '4564564567',
      address: 'Checkout DB Address',
      id_proof: 'CKDB-ID',
    });
    await page.locator('nav >> text=Tenants').click();
    await page.click('text=Checkout DB Tenant');
    const actionButtons = page.locator('button.rounded-full.bg-rose-50.text-rose-600');
    await actionButtons.last().click();
    await page.locator('button:has-text("Confirm")').click();
    await page.waitForTimeout(500);
    const tenantAfter = await page.evaluate(() => {
      const tenants = JSON.parse(localStorage.getItem('hostel_tenants') || '[]');
      return tenants.find((t: any) => t.name === 'Checkout DB Tenant');
    });
    expect(tenantAfter.status).toBe('inactive');
    expect(tenantAfter.checkout_date).toBeDefined();
    expect(tenantAfter.room_number).toBe('CHECKED_OUT');
  });

  test('TC-14.7: Payment adds to tenant paid_rent in DB', async ({ page }) => {
    await addTestTenant(page, {
      name: 'Pay DB Tenant',
      phone: '7897897890',
      address: 'Pay DB Address',
      id_proof: 'PAYDB-ID',
    });
    await page.locator('nav >> text=Tenants').click();
    await page.click('text=Pay DB Tenant');
    await page.click('button:has-text("Add Payment")');
    const modal = page.locator('.fixed .bg-white');
    await modal.locator('input[type="number"]').first().fill('5000');
    await modal.locator('input[type="number"]').nth(1).fill('2000');
    await page.click('text=Save Payment');
    await page.waitForTimeout(500);
    const tenant = await page.evaluate(() => {
      const tenants = JSON.parse(localStorage.getItem('hostel_tenants') || '[]');
      return tenants.find((t: any) => t.name === 'Pay DB Tenant');
    });
    expect(tenant.paid_rent).toBe(2000);
  });

  test('TC-14.8: Deleting payment subtracts from paid_rent in DB', async ({ page }) => {
    await addTestTenant(page, {
      name: 'DelPay Tenant',
      phone: '1472583690',
      address: 'DelPay Address',
      id_proof: 'DELPAY-ID',
    });
    await page.locator('nav >> text=Tenants').click();
    await page.click('text=DelPay Tenant');
    await page.click('button:has-text("Add Payment")');
    const modal = page.locator('.fixed .bg-white');
    await modal.locator('input[type="number"]').first().fill('5000');
    await modal.locator('input[type="number"]').nth(1).fill('3000');
    await page.click('text=Save Payment');
    await page.waitForTimeout(500);
    await page.locator('button:has-text("Delete")').first().click();
    await page.locator('button:has-text("Confirm")').click();
    await page.waitForTimeout(500);
    const tenant = await page.evaluate(() => {
      const tenants = JSON.parse(localStorage.getItem('hostel_tenants') || '[]');
      return tenants.find((t: any) => t.name === 'DelPay Tenant');
    });
    expect(tenant.paid_rent).toBe(0);
  });
});


// ═══════════════════════════════════════════════════════════════════════
// 15. UI & VISUAL ELEMENTS
// ═══════════════════════════════════════════════════════════════════════
test.describe('15. UI & Visual', () => {

  test.beforeEach(async ({ page }) => {
    await skipSplash(page);
  });

  test('TC-15.1: Header displays hostel name', async ({ page }) => {
    const text = await page.locator('header h1').textContent();
    expect(text).toContain('Hostel');
  });

  test('TC-15.2: Toast notifications auto-dismiss after ~3.5s', async ({ page }) => {
    await addTestTenant(page, {
      name: 'Toast Tenant',
      phone: '9990001111',
      address: 'Toast Address',
      id_proof: 'TOAST-ID',
    });
    await expect(page.locator('text=Tenant registered successfully')).toBeVisible();
    await page.waitForTimeout(4500);
    await expect(page.locator('text=Tenant registered successfully')).not.toBeVisible();
  });

  test('TC-15.3: Confirmation dialog Cancel dismisses it', async ({ page }) => {
    await page.click('text=View Defaulters');
    await page.click('text=Generate Rent Manually');
    await expect(page.locator('button:has-text("Cancel")')).toBeVisible();
    await page.locator('button:has-text("Cancel")').click();
    await page.waitForTimeout(500);
    await expect(page.locator('.fixed:has-text("Generate Monthly Rent")')).not.toBeVisible();
  });

  test('TC-15.4: App uses max-width constraint for mobile layout', async ({ page }) => {
    const container = page.locator('.max-w-md').first();
    await expect(container).toBeVisible();
  });

  test('TC-15.5: Room cards show correct color for empty rooms', async ({ page }) => {
    await page.locator('nav >> text=Rooms').click();
    const firstRoom = page.locator('.grid.grid-cols-3 button').first();
    await expect(firstRoom).toHaveClass(/bg-white/);
  });
});


// ═══════════════════════════════════════════════════════════════════════
// 16. END-TO-END INTEGRATION FLOWS
// ═══════════════════════════════════════════════════════════════════════
test.describe('16. End-to-End Integration Flows', () => {

  test('TC-16.1: Add tenant → Record payment → Verify on dashboard', async ({ page }) => {
    await skipSplash(page);
    await addTestTenant(page, {
      name: 'E2E Tenant',
      phone: '8888777766',
      address: 'E2E Address, City',
      id_proof: 'E2E-AADHAAR-1234',
      monthly_rent: '6000',
    });
    await expect(page.locator('text=/1\\/100/')).toBeVisible();
    await page.locator('nav >> text=Tenants').click();
    await page.click('text=E2E Tenant');
    await page.click('button:has-text("Add Payment")');
    const modal = page.locator('.fixed .bg-white');
    await modal.locator('input[type="number"]').first().fill('6000');
    await modal.locator('input[type="number"]').nth(1).fill('6000');
    await page.click('text=Save Payment');
    await expect(page.locator('text=Payment recorded')).toBeVisible();
    await page.locator('nav >> text=Home').click();
    await expect(page.locator('text=Total Pending Rent')).toBeVisible();
  });

  test('TC-16.2: Add room → Add tenant to room → Verify on Room Map', async ({ page }) => {
    await skipSplash(page);
    await page.locator('nav >> text=Rooms').click();
    await page.click('text=Edit Rooms');
    const form = page.locator('form');
    await form.locator('input[type="text"]').fill('50');
    await form.locator('input[type="number"]').fill('2');
    await form.locator('button[type="submit"]').click();
    await expect(page.locator('text=Room added successfully')).toBeVisible();
    await page.locator('nav >> text=Home').click();
    await waitForApp(page);
    await addTestTenant(page, {
      name: 'Room50 Tenant',
      phone: '5550001234',
      address: 'Room 50 Address',
      id_proof: 'R50-ID',
      room: '50',
    });
    await page.locator('nav >> text=Rooms').click();
    await page.locator('button:has-text("1/2 Filled")').click();
    await expect(page.locator('text=Room50 Tenant')).toBeVisible();
  });

  test('TC-16.3: Add tenant → Checkout → Verify in history', async ({ page }) => {
    await skipSplash(page);
    await addTestTenant(page, {
      name: 'Checkout Flow User',
      phone: '6660001234',
      address: 'Checkout Flow Address',
      id_proof: 'CF-ID',
    });
    await page.locator('nav >> text=Tenants').click();
    await page.click('text=Checkout Flow User');
    const actionButtons = page.locator('button.rounded-full.bg-rose-50.text-rose-600');
    await actionButtons.last().click();
    await page.locator('button:has-text("Confirm")').click();
    await expect(page.locator('text=Tenant checked out')).toBeVisible();
    await page.locator('nav >> text=Tenants').click();
    await expect(page.locator('text=Checkout Flow User')).not.toBeVisible();
    await page.locator('nav button:has-text("Settings")').click();
    await page.click('text=Checkout History');
    await expect(page.locator('text=Checkout Flow User')).toBeVisible();
  });

  test('TC-16.4: Multiple tenants → Search → Verify filtering', async ({ page }) => {
    await skipSplash(page);
    await addTestTenant(page, {
      name: 'Alpha Tenant',
      phone: '1110001111',
      address: 'Alpha Address',
      id_proof: 'ALPHA-ID',
      room: '1',
    });
    await addTestTenant(page, {
      name: 'Beta Tenant',
      phone: '2220002222',
      address: 'Beta Address',
      id_proof: 'BETA-ID',
      room: '2',
    });
    await addTestTenant(page, {
      name: 'Gamma Tenant',
      phone: '3330003333',
      address: 'Gamma Address',
      id_proof: 'GAMMA-ID',
      room: '3',
    });
    await page.locator('nav >> text=Tenants').click();
    await page.fill('input[placeholder*="Search"]', 'Beta');
    await expect(page.locator('text=Beta Tenant')).toBeVisible();
    await expect(page.locator('text=Alpha Tenant')).not.toBeVisible();
    await expect(page.locator('text=Gamma Tenant')).not.toBeVisible();
    await page.fill('input[placeholder*="Search"]', '');
    await expect(page.locator('text=Alpha Tenant')).toBeVisible();
    await expect(page.locator('text=Beta Tenant')).toBeVisible();
    await expect(page.locator('text=Gamma Tenant')).toBeVisible();
  });

  test('TC-16.5: Chat assistant answers with real data', async ({ page }) => {
    await skipSplash(page);
    await addTestTenant(page, {
      name: 'Chat Data Tenant',
      phone: '4440004444',
      address: 'Chat Data Address',
      id_proof: 'CHAT-ID',
    });
    await page.locator('header button').first().click();
    const input = page.locator('input[placeholder="Ask a question..."]');
    await input.fill('How many tenants?');
    await input.press('Enter');
    await expect(page.locator('text=/1 active tenant/')).toBeVisible({ timeout: 5000 });
  });

  test('TC-16.6: Add expense → Verify dashboard profit/loss updates', async ({ page }) => {
    await skipSplash(page);
    await addTestTenant(page, {
      name: 'PnL Tenant',
      phone: '7770001234',
      address: 'PnL Address',
      id_proof: 'PNL-ID',
      monthly_rent: '10000',
    });
    await page.locator('.grid.grid-cols-4 button').nth(2).click();
    await page.locator('button:has-text("Add")').last().click();
    await page.locator('select:has(option[value="Electricity"])').selectOption('Electricity');
    await page.locator('input[type="number"]').fill('15000');
    await page.click('text=Save Expense');
    await expect(page.locator('text=Expense added')).toBeVisible();
    await page.locator('nav >> text=Home').click();
    await waitForApp(page);
    await expect(page.locator('text=/Profit|Loss/')).toBeVisible();
  });
});
