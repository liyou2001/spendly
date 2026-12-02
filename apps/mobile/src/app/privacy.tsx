import Head from 'expo-router/head';
import { Platform } from 'react-native';

import { Bullets, InlineLink, Paragraph, Prose, ProseSection, Screen, Text } from '@/components';
import { PRIVACY_UPDATED, SUPPORT_EMAIL } from '@/lib/contact';
import { goBack } from '@/lib/navigation';

// Open to everyone, signed in or not: the App Store listing, the sign-in screen and Me all link
// here. Keep it true to what the code does; when that changes, change this and PRIVACY_UPDATED.

export default function Privacy() {
  const email = <InlineLink href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</InlineLink>;

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']} onBack={() => goBack('/')}>
      {/* Web only: in the app, Head expects a website to hand off to and shows an alert. */}
      {Platform.OS === 'web' ? (
        <Head>
          <title>Privacy policy · Spendly</title>
        </Head>
      ) : null}
      <Prose>
        <ProseSection title="">
          <Text variant="screenTitle" accessibilityRole="header">
            Privacy policy
          </Text>
          <Text variant="small">Last updated {PRIVACY_UPDATED}</Text>
          <Paragraph>
            Spendly is a budgeting app for splitting shared expenses. This page says what Spendly
            collects, why, who can see it and how to delete it. Questions? Email {email}.
          </Paragraph>
        </ProseSection>

        <ProseSection title="What Spendly collects">
          <Bullets
            items={[
              'Your account: your email address, your first and last name, and a username. If you sign in with Apple or Google, they share your email and name with Spendly. Apple lets you hide your email behind a relay address.',
              'Payment usernames you add (Venmo, PayPal, Cash App), so people can pay you. Spendly never moves money and never sees your bank or card details.',
              'What you enter: expenses with their store, date, items and prices, who each item was for, payments between you and other people, and your categories and budgets.',
              'Receipts: photos you scan, and receipt emails you forward. A forwarded email is read once and not stored. Spendly keeps who sent it, its subject, and the draft expense it was read into.',
              'People you add: the names of the people you split with, and their phone numbers if you enter them.',
              'From your phone: a push notification token and your time zone. Feedback you send includes the app version and whether you’re on iOS, Android or the web.',
              'From a payment link, if you don’t have an account: only what you choose to send. That’s a note that something looks wrong, a message that you paid, and your phone number if you ask for texts.',
            ]}
          />
          <Paragraph>
            Spendly has no ads and no tracking or analytics tools, and it doesn’t sell or rent your
            information to anyone.
          </Paragraph>
        </ProseSection>

        <ProseSection title="What it’s used for">
          <Paragraph>
            Only to run the app: working out shares and who owes whom, showing your budget, reading
            receipts into drafts for you to check, and sending reminders about unpaid debts.
            Reminders are push notifications. Texts only ever go to a phone number whose owner asked
            for them, and replying STOP ends them.
          </Paragraph>
        </ProseSection>

        <ProseSection title="Who can see what">
          <Bullets
            items={[
              'People in a group see every expense in that group in full: the items, who each was for, the total, every share, and the receipt photo if it was kept. They also see your name, username and payment usernames.',
              'Your categories and budgets are private to you.',
              'A payment link shows the person it was made for the bills behind what they owe, with your name and payment usernames. Anyone who has the link can open it, so send it only to that person. You can turn a link off at any time.',
              'People outside your groups see nothing.',
            ]}
          />
        </ProseSection>

        <ProseSection title="Companies that handle data for Spendly">
          <Bullets
            items={[
              'Supabase: the database, sign-in and receipt photo storage.',
              'Anthropic (Claude) or Google (Gemini): reading receipt photos and forwarded receipts into line items.',
              'Apple and Google: sign-in, if you choose them, and delivering push notifications, through Expo.',
              'Resend: sending emails, such as sign-in codes.',
              'Cloudflare: receiving the receipts you forward.',
              'A texting provider (Twilio or Telnyx): reminder texts to people who asked for them.',
              'Vercel: hosting this website and the payment page.',
            ]}
          />
          <Paragraph>They get only what they need to do that job.</Paragraph>
        </ProseSection>

        <ProseSection title="Keeping and deleting your data">
          <Paragraph>
            Spendly keeps your data for as long as you have an account. Receipt photos that aren’t
            saved with an expense are deleted within a day.
          </Paragraph>
          <Paragraph>
            You can delete your account in the app at any time: Me, then Delete account. It happens
            right away and can’t be undone.
          </Paragraph>
          <Bullets
            items={[
              'Deleted: your profile and payment usernames, your categories and budgets, your receipt scans, the addresses you forward from, your feedback, and every group that nobody else with an account is in, with all its expenses, payments and receipt photos.',
              'Kept: groups you share with other people who have accounts. Their records depend on those expenses and payments, so they stay as they were, and you stay in the group by name only, no longer tied to an account.',
              'Also kept: a record of texts Spendly sent and of who agreed to get them, which texting rules require.',
            ]}
          />
          <Paragraph>
            Expenses are never silently changed. Correcting one keeps the earlier version, marked as
            voided, so everyone in the group can see what changed.
          </Paragraph>
          <Paragraph>
            If you can’t get into the app, or you want a copy of your data or something corrected,
            email {email} from the address on your account.
          </Paragraph>
        </ProseSection>

        <ProseSection title="Security">
          <Paragraph>
            Data is encrypted on its way between the app and the server. The database itself
            enforces who can read what, so the rules above don’t depend on the app. Your sign-in is
            stored encrypted on your phone.
          </Paragraph>
        </ProseSection>

        <ProseSection title="Children">
          <Paragraph>
            Spendly isn’t meant for children under 13, and doesn’t knowingly collect information
            from them.
          </Paragraph>
        </ProseSection>

        <ProseSection title="Changes">
          <Paragraph>
            When this policy changes, this page and the date at the top change with it.
          </Paragraph>
        </ProseSection>
      </Prose>
    </Screen>
  );
}
