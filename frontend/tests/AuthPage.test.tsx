import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { AuthPage } from '../src/components/AuthPage';
import { expectNoAxeViolations } from './a11yHelper';

describe('AuthPage Split Layout, Validation, Error Codes & Redirect', () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
  });

  it('renders split layout with truthful branded gradient panel, switches modes, and submits credentials', async () => {
    const user = userEvent.setup();
    const onLogin = vi.fn();
    const onRegister = vi.fn();

    const { container } = render(
      <AuthPage onLogin={onLogin} onRegister={onRegister} />
    );

    expect(screen.getByRole('main')).toBeInTheDocument();
    const brandPanel = screen.getByTestId('auth-brand-panel');
    expect(brandPanel).toBeInTheDocument();
    expect(within(brandPanel).getByText(/atomic seat reservation/i)).toBeInTheDocument();
    expect(
      within(brandPanel).getByText(/free cancellation until the event starts/i)
    ).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
    expect(screen.queryByText(/fill demo/i)).not.toBeInTheDocument();

    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/full name/i), 'Alice Doe');
    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /register/i }));

    expect(onRegister).toHaveBeenCalledWith({
      name: 'Alice Doe',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    await expectNoAxeViolations(container);
  });

  it('validates fields inline with aria-invalid and field-level alerts without calling submit handlers', async () => {
    const user = userEvent.setup();
    const onLogin = vi.fn();
    const onRegister = vi.fn();

    render(<AuthPage onLogin={onLogin} onRegister={onRegister} />);

    const emailInput = screen.getByLabelText(/email/i);
    const passwordInput = screen.getByLabelText(/^password$/i);

    await user.type(emailInput, 'not-an-email');
    await user.tab();

    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(onLogin).not.toHaveBeenCalled();
    expect(passwordInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/please enter your password/i)).toBeInTheDocument();

    // Switch to register and verify inline name and short password validation
    await user.click(screen.getByRole('button', { name: /create account/i }));
    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/^password$/i), '123');
    await user.click(screen.getByRole('button', { name: /register/i }));

    expect(onRegister).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/full name/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/please enter your full name/i)).toBeInTheDocument();
    expect(
      screen.getByText(/password must be at least 6 characters/i)
    ).toBeInTheDocument();
  });

  it('toggles password visibility and displays accessible loading state on submit button', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <AuthPage onLogin={vi.fn()} onRegister={vi.fn()} loading={false} />
    );

    const passwordInput = screen.getByLabelText(/^password$/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    const toggleBtn = screen.getByRole('button', { name: /show password/i });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');

    await user.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: /hide password/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    await user.click(screen.getByRole('button', { name: /hide password/i }));
    expect(passwordInput).toHaveAttribute('type', 'password');

    rerender(<AuthPage onLogin={vi.fn()} onRegister={vi.fn()} loading={true} />);
    const submitBtn = screen.getByRole('button', { name: /signing in/i });
    expect(submitBtn).toBeDisabled();
    expect(submitBtn).toHaveAttribute('aria-busy', 'true');
  });

  it('maps stable server error codes cleanly inside AuthPage alert banner', () => {
    const { rerender } = render(
      <AuthPage
        onLogin={vi.fn()}
        onRegister={vi.fn()}
        error={{ code: 'EMAIL_TAKEN', message: 'Duplicate email' }}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      /account with this email already exists/i
    );

    rerender(
      <AuthPage
        onLogin={vi.fn()}
        onRegister={vi.fn()}
        error={{
          code: 'ACCOUNT_LOCKED',
          message: 'Locked',
          details: { retryAfterSeconds: 45 },
        }}
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/45 seconds/i);
  });

  it('captures original destination when logged out and redirects back after login or register', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/events/evt-9');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url.endsWith('/auth/login')) {
        return new Response(
          JSON.stringify({
            token: 'fresh-jwt',
            user: { id: 'u-1', name: 'Maya', email: 'maya@example.com', role: 'USER' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.endsWith('/auth/me')) {
        return new Response(
          JSON.stringify({
            user: { id: 'u-1', name: 'Maya', email: 'maya@example.com', role: 'USER' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.endsWith('/events/evt-9')) {
        return new Response(
          JSON.stringify({
            event: {
              id: 'evt-9',
              eventCode: 'CON-09',
              name: 'Return Destination Concert',
              venue: 'Harbor Dome',
              category: 'concert',
              dateTime: new Date(Date.now() + 7 * 86400 * 1000).toISOString(),
              ticketPrice: 499,
              seatsAvailable: 25,
              description: 'Live return redirect test',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.endsWith('/bookings/me')) {
        return new Response(JSON.stringify({ bookings: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response(
        JSON.stringify({
          events: [],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    render(<App />);

    // Unauthenticated visitor to /events/evt-9 is routed to /login?redirect=%2Fevents%2Fevt-9
    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
      expect(new URLSearchParams(window.location.search).get('redirect')).toBe(
        '/events/evt-9'
      );
    });
    expect(screen.getByText(/\/events\/evt-9/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email/i), 'maya@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    // Redirects straight back to /events/evt-9 and renders the event details
    await screen.findByRole('heading', {
      level: 1,
      name: /return destination concert/i,
    });
    expect(window.location.pathname).toBe('/events/evt-9');
  });

  it('opens in register mode on /register?redirect=... and ignores unsafe external redirects', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/register?redirect=//evil.example.com');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url.endsWith('/auth/register')) {
        return new Response(
          JSON.stringify({
            token: 'reg-jwt',
            user: { id: 'u-2', name: 'Riya', email: 'riya@example.com', role: 'USER' },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.endsWith('/auth/me')) {
        return new Response(
          JSON.stringify({
            user: { id: 'u-2', name: 'Riya', email: 'riya@example.com', role: 'USER' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.endsWith('/bookings/me')) {
        return new Response(JSON.stringify({ bookings: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response(
        JSON.stringify({
          events: [],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    render(<App />);

    expect(
      screen.getByRole('heading', { name: /create your account/i })
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/full name/i), 'Riya Sen');
    await user.type(screen.getByLabelText(/email/i), 'riya@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /register/i }));

    await screen.findByRole('heading', { name: /explore upcoming events/i });
    expect(window.location.pathname).toBe('/');
  });
});
