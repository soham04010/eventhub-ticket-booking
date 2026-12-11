import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AuthPage } from '../src/components/AuthPage';
import { expectNoAxeViolations } from './a11yHelper';

describe('AuthPage', () => {
  it('renders login form by default without hardcoded demo credentials and allows switching to registration', async () => {
    const user = userEvent.setup();
    const onLogin = vi.fn();
    const onRegister = vi.fn();

    const { container } = render(
      <AuthPage onLogin={onLogin} onRegister={onRegister} />
    );

    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.queryByText(/fill demo/i)).not.toBeInTheDocument();

    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/full name/i), 'Alice Doe');
    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /register/i }));

    expect(onRegister).toHaveBeenCalledWith({
      name: 'Alice Doe',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    await expectNoAxeViolations(container);
  });

  it('submits login credentials and renders accessible error alert when provided', async () => {
    const user = userEvent.setup();
    const onLogin = vi.fn();

    render(
      <AuthPage
        onLogin={onLogin}
        onRegister={vi.fn()}
        error="Incorrect email or password."
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      /incorrect email or password/i
    );

    await user.type(screen.getByLabelText(/email/i), 'alex@example.com');
    await user.type(screen.getByLabelText(/password/i), 'User123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(onLogin).toHaveBeenCalledWith({
      email: 'alex@example.com',
      password: 'User123!',
    });
  });
});
