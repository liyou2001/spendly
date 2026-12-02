import { useState } from 'react';

import { Bullets, Button, FormMessage, Paragraph, ProseSection, Screen } from '@/components';
import { confirmAction } from '@/lib/confirm';
import { deleteAccount, friendlyError } from '@/lib/data';
import { goBack } from '@/lib/navigation';

/** Me → Delete account: says exactly what goes and what stays, then asks once more. */
export default function DeleteAccount() {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setDeleting(true);
    setError(null);
    try {
      // On success the session ends and the route guard shows sign-in.
      await deleteAccount();
    } catch (e) {
      setError(friendlyError(e as Error));
      setDeleting(false);
    }
  }

  return (
    <Screen title="Delete account" onBack={() => goBack('/me')}>
      <Paragraph>
        This deletes your Spendly account for good, right away. It can’t be undone.
      </Paragraph>

      <ProseSection title="What’s deleted">
        <Bullets
          items={[
            'Your profile: name, username and payment usernames.',
            'Your categories and budgets.',
            'Your Personal expenses, and every group nobody else with an account is in, with its expenses, payments and receipt photos.',
            'Your receipt scans and the addresses you forward receipts from.',
          ]}
        />
      </ProseSection>

      <ProseSection title="What stays">
        <Paragraph>
          Groups you share with other people who have accounts keep their expenses and payments, so
          their records still add up. You stay in those groups by name, without an account.
        </Paragraph>
        <Paragraph>
          If someone owes you money, or you owe them, settle up first. Afterwards you won’t be able
          to see balances or confirm payments.
        </Paragraph>
      </ProseSection>

      {error ? <FormMessage message={error} /> : null}
      <Button
        label="Delete my account"
        loading={deleting}
        onPress={() =>
          confirmAction({
            title: 'Delete your account?',
            message: 'Your account and everything that’s only yours will be gone for good.',
            confirmLabel: 'Delete account',
            onConfirm: () => void remove(),
          })
        }
      />
    </Screen>
  );
}
