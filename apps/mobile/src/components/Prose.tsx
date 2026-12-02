import type { ReactNode } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { colors, space } from '@/theme';

import { Text } from './Text';

// Long-form pages (privacy policy, support): headings, paragraphs, bullet lists and links.

/** A column of reading width, centered in a wide browser window. */
export function Prose({ children }: { children: ReactNode }) {
  return <View style={styles.column}>{children}</View>;
}

/** A heading with the paragraphs and lists under it. A blank title groups them without one. */
export function ProseSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      {title ? (
        <Text variant="sectionHeading" accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

export function Paragraph({ children }: { children: ReactNode }) {
  return <Text variant="body">{children}</Text>;
}

export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <View style={styles.list}>
      {items.map((item, i) => (
        <View key={i} style={styles.item}>
          <View style={styles.dot} />
          <Text variant="body" style={styles.itemText}>
            {item}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Underlined text inside a paragraph that opens a web page or an email. */
export function InlineLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Text
      variant="body"
      style={styles.link}
      accessibilityRole="link"
      onPress={() => void Linking.openURL(href)}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  column: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    gap: space.section,
  },
  section: {
    gap: space.md,
  },
  list: {
    gap: space.sm,
  },
  item: {
    flexDirection: 'row',
    gap: space.md,
  },
  // Sits at the middle of the first line of body text (22px line height).
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 9,
    backgroundColor: colors.ink,
  },
  itemText: {
    flex: 1,
  },
  link: {
    textDecorationLine: 'underline',
  },
});
