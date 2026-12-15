/**
 * Info tab — the website's own words for the experience cards, the
 * policies, the company description, and contacts (static/index.html),
 * plus the scripted "Common questions" answers from the website's
 * customer.js chat helper. No rates appear anywhere on this screen.
 */

import * as Linking from 'expo-linking';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { askSupport } from '../../api/client';

import { colors, styles } from '../../components/ui';

const EXPERIENCES = [
  {
    title: 'Airport pickups',
    body: 'Meet and greet at arrivals, flight number collected, and 60 minutes of free waiting time after landing.',
  },
  {
    title: 'Business travel',
    body: 'On-time pickup, a quiet premium car, and a professional chauffeur — door to door, anywhere in the USA.',
  },
  {
    title: 'By the hour',
    body: 'Keep your chauffeur for as long as you need — meetings, errands, and evenings out, on your schedule.',
  },
];

const FAQS = [
  {
    question: 'How do I book?',
    answer:
      'Fill in the booking form, tap View options, choose your class, pay by card, and your chauffeur will be assigned right after payment.',
  },
  {
    question: 'When do I see the total?',
    answer:
      'After you tap View options and choose your class, you see one single total for the ride. No breakdown, no hidden charges.',
  },
  {
    question: 'Cancellation rules',
    answer:
      'Cancellation is free more than 1 hour before pickup, with a full refund. Within 1 hour of pickup, the full price applies.',
  },
  {
    question: 'Waiting time',
    answer:
      'Waiting is free for 60 minutes at airports and 15 minutes at other pickups. After that, waiting is charged at $1 per minute.',
  },
  {
    question: 'What if I left something in the car?',
    answer:
      'Please email info@noelchauffer.com with your pickup date and time, and the team will help you get it back.',
  },
];

export default function InfoScreen() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [chatLog, setChatLog] = useState<{ who: string; text: string }[]>([
    {
      who: 'bot',
      text: 'Hello, and welcome to Noel Chauffer. Ask me about your ride — give me your booking number (NC-123456) and I can tell you where your chauffeur is and your pickup time.',
    },
  ]);
  const [chatBusy, setChatBusy] = useState(false);
  async function sendChat() {
    const q = chatInput.trim();
    if (!q || chatBusy) return;
    setChatInput('');
    setChatLog((log) => [...log, { who: 'user', text: q }]);
    setChatBusy(true);
    try {
      const answer = await askSupport(q);
      setChatLog((log) => [...log, { who: 'bot', text: answer }]);
    } catch {
      setChatLog((log) => [
        ...log,
        { who: 'bot', text: 'Support chat is unavailable right now. Please email info@noelchauffer.com.' },
      ]);
    } finally {
      setChatBusy(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scrollContent}>
      <Text style={styles.heroTitle}>Leave the driving to us.</Text>
      <Text style={styles.heroSub}>
        A professional chauffeur, a premium car, and an on-time pickup — anywhere in the USA.
      </Text>

      <Text style={styles.sectionTitle}>The experience</Text>
      {EXPERIENCES.map((item) => (
        <View key={item.title} style={infoStyles.card}>
          <Text style={infoStyles.cardTitle}>{item.title}</Text>
          <Text style={infoStyles.cardBody}>{item.body}</Text>
        </View>
      ))}

      <Text style={styles.sectionTitle}>Policies</Text>
      <Text style={infoStyles.policyTitle}>Payment</Text>
      <Text style={infoStyles.policyBody}>
        Payment is by card, before your chauffeur is assigned. You see one single total before you
        pay — no breakdown, no hidden charges.
      </Text>
      <Text style={infoStyles.policyTitle}>Cancellation</Text>
      <Text style={infoStyles.policyBody}>
        Cancellation is free more than 1 hour before pickup, with a full refund. If you cancel
        within 1 hour of pickup, the full price applies.
      </Text>
      <Text style={infoStyles.policyTitle}>Waiting time</Text>
      <Text style={infoStyles.policyBody}>
        Waiting is free for 60 minutes at airports and 15 minutes at other pickups. After the free
        waiting time, waiting is charged at $1 per minute.
      </Text>
      <Text style={infoStyles.policyTitle}>No-show</Text>
      <Text style={infoStyles.policyBody}>
        If you do not show up, the full price applies. The chauffeur waits 60 minutes at airports
        and 30 minutes at other pickups.
      </Text>

      <Text style={styles.sectionTitle}>Common questions</Text>
      {FAQS.map((faq, index) => (
        <View key={faq.question} style={infoStyles.faqRow}>
          <TouchableOpacity onPress={() => setOpenFaq(openFaq === index ? null : index)} accessibilityRole="button">
            <Text style={infoStyles.faqQuestion}>{faq.question}</Text>
          </TouchableOpacity>
          {openFaq === index ? <Text style={infoStyles.faqAnswer}>{faq.answer}</Text> : null}
        </View>
      ))}

      <Text style={styles.sectionTitle}>Our company</Text>
      <Text style={infoStyles.policyBody}>
        Noel Chauffer is a luxury chauffeur service across the USA. Book in a minute, see one
        single total, pay by card, and a professional chauffeur arrives in a premium car — on
        time, every time.
      </Text>

      <Text style={styles.sectionTitle}>Chat with us</Text>
      <View style={infoStyles.chatBox}>
        {chatLog.map((m, i) => (
          <Text key={i} style={m.who === 'user' ? infoStyles.chatUser : infoStyles.chatBot}>
            {m.text}
          </Text>
        ))}
        <TextInput
          style={infoStyles.chatInput}
          value={chatInput}
          onChangeText={setChatInput}
          placeholder="Ask about your ride, e.g. Where is my driver? NC-123456"
          placeholderTextColor={colors.grey}
          onSubmitEditing={() => void sendChat()}
          returnKeyType="send"
        />
        <TouchableOpacity style={infoStyles.chatSend} onPress={() => void sendChat()} accessibilityRole="button">
          <Text style={infoStyles.chatSendText}>{chatBusy ? 'Sending…' : 'Send'}</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Contacts</Text>
      <Text style={infoStyles.policyBody}>
        For help with a booking, a lost item, or anything else, email us. The team replies within
        24 hours. For a booked ride, please mention your pickup date and time.
      </Text>
      <TouchableOpacity onPress={() => void Linking.openURL('mailto:info@noelchauffer.com')}>
        <Text style={infoStyles.email}>info@noelchauffer.com</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const infoStyles = StyleSheet.create({
  card: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 3,
    padding: 14,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 4,
  },
  cardBody: {
    fontSize: 14,
    color: colors.grey,
    lineHeight: 20,
  },
  policyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
    marginTop: 12,
  },
  policyBody: {
    fontSize: 14,
    color: colors.grey,
    lineHeight: 20,
    marginTop: 4,
  },
  faqRow: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingVertical: 12,
  },
  faqQuestion: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.ink,
  },
  faqAnswer: {
    fontSize: 14,
    color: colors.grey,
    lineHeight: 20,
    marginTop: 6,
  },
  chatBox: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 3,
    padding: 14,
    marginBottom: 12,
  },
  chatBot: { fontSize: 14, color: colors.ink, lineHeight: 20, marginBottom: 10 },
  chatUser: {
    fontSize: 14,
    color: colors.black,
    fontWeight: '600',
    lineHeight: 20,
    marginBottom: 10,
    textAlign: 'right',
  },
  chatInput: {
    borderWidth: 1,
    borderColor: colors.fieldBorder,
    borderRadius: 3,
    padding: 10,
    fontSize: 14,
    color: colors.ink,
    backgroundColor: colors.white,
    marginBottom: 10,
  },
  chatSend: {
    backgroundColor: colors.gold,
    borderRadius: 3,
    paddingVertical: 12,
    alignItems: 'center',
  },
  chatSendText: { fontSize: 15, fontWeight: '700', color: colors.black },
  email: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.black,
    textDecorationLine: 'underline',
    marginTop: 6,
  },
});
