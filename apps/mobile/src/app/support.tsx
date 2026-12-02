import { router } from 'expo-router';
import Head from 'expo-router/head';
import { Platform } from 'react-native';

import { InlineLink, Paragraph, Prose, ProseSection, Screen, Text, TextButton } from '@/components';
import { SUPPORT_EMAIL } from '@/lib/contact';
import { goBack } from '@/lib/navigation';

// Open to everyone, signed in or not: the App Store listing links here.

const QUESTIONS: { title: string; body: string }[] = [
  {
    title: 'I didn’t get my sign-in code',
    body: 'Check your spam folder. Codes last an hour, and only the newest one works, so if you asked twice, use the latest email. Then tap “Send a new code”.',
  },
  {
    title: 'A payment link won’t open',
    body: 'The person who sent it may have turned it off, or part of the link was cut off when it was copied. Ask them to send a new one.',
  },
  {
    title: 'Something on an expense is wrong',
    body: 'Only the person who paid, or whoever entered it, can edit or void an expense. In the app, ask them to fix it. On a payment link, tap “Something looks wrong” to send them a note.',
  },
  {
    title: 'Stop texts from Spendly',
    body: 'Reply STOP to any text. You won’t get another.',
  },
  {
    title: 'Delete my account',
    body: 'In the app, go to Me, then Delete account. It removes your account and everything that’s only yours, right away. Groups you share with other people keep their history, with you in them by name only. If you can’t get into the app, email us from the address on your account and we’ll delete it for you.',
  },
];

export default function Support() {
  return (
    <Screen edges={['top', 'bottom', 'left', 'right']} onBack={() => goBack('/')}>
      {/* Web only: in the app, Head expects a website to hand off to and shows an alert. */}
      {Platform.OS === 'web' ? (
        <Head>
          <title>Support · Spendly</title>
        </Head>
      ) : null}
      <Prose>
        <ProseSection title="">
          <Text variant="screenTitle" accessibilityRole="header">
            Support
          </Text>
          <Paragraph>
            Stuck, or found something broken? Email{' '}
            <InlineLink href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</InlineLink> and a person
            will read it. In the app, Me then Send feedback reaches us too.
          </Paragraph>
        </ProseSection>

        {QUESTIONS.map((question) => (
          <ProseSection key={question.title} title={question.title}>
            <Paragraph>{question.body}</Paragraph>
          </ProseSection>
        ))}

        <TextButton label="Privacy policy" onPress={() => router.push('/privacy')} />
      </Prose>
    </Screen>
  );
}
