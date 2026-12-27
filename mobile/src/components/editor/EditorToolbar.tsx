import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Heading1,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Pilcrow,
  Redo2,
  RemoveFormatting,
  Sparkles,
  Underline,
  Undo2,
} from 'lucide-react-native';
import { useTheme } from '../../store/themeStore';

export interface EditorToolbarState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  h1: boolean;
  h2: boolean;
  paragraph: boolean;
  bulletList: boolean;
  orderedList: boolean;
  align: 'left' | 'center' | 'right' | 'justify';
  canUndo: boolean;
  canRedo: boolean;
}

export const INITIAL_TOOLBAR_STATE: EditorToolbarState = {
  bold: false,
  italic: false,
  underline: false,
  h1: false,
  h2: false,
  paragraph: true,
  bulletList: false,
  orderedList: false,
  align: 'left',
  canUndo: false,
  canRedo: false,
};

interface EditorToolbarProps {
  state: EditorToolbarState;
  disabled?: boolean;
  selectedText: string;
  onCommand: (cmd: string, value?: string) => void;
  onOpenInlineAi: (action: 'improve' | 'grammar' | 'shorten' | 'expand' | 'ask') => void;
}

export function EditorToolbar({
  state,
  disabled = false,
  selectedText,
  onCommand,
  onOpenInlineAi,
}: EditorToolbarProps) {
  const { colors } = useTheme();
  const btn = (
    key: string,
    active: boolean,
    onPress: () => void,
    icon: React.ReactNode,
    isDisabled = false
  ) => (
    <TouchableOpacity
      key={key}
      style={[
        styles.btn,
        active && { backgroundColor: colors.primaryLight },
        (disabled || isDisabled) && styles.btnDisabled,
      ]}
      onPress={onPress}
      disabled={disabled || isDisabled}
      activeOpacity={0.7}
    >
      {icon}
    </TouchableOpacity>
  );

  const color = (active: boolean) => (active ? colors.primaryDark : colors.textSecondary);

  return (
    <View style={[styles.wrapper, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
      {selectedText.trim().length > 0 && !disabled ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.inlineAiBar,
            { backgroundColor: colors.primaryLight, borderBottomColor: colors.primaryBorder },
          ]}
        >
          <View style={styles.aiBadge}>
            <Sparkles size={12} color={colors.primaryDark} />
            <Text style={[styles.aiBadgeText, { color: colors.primaryDark }]}>AI</Text>
          </View>
          {(
            [
              { id: 'improve', label: 'Improve' },
              { id: 'grammar', label: 'Fix Grammar' },
              { id: 'shorten', label: 'Shorten' },
              { id: 'expand', label: 'Expand' },
              { id: 'ask', label: 'Ask AI' },
            ] as const
          ).map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.aiChip, { backgroundColor: colors.surface, borderColor: colors.primaryBorder }]}
              onPress={() => onOpenInlineAi(item.id)}
            >
              <Text style={[styles.aiChipText, { color: colors.primaryDark }]}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.toolbar}
      >
        {btn('undo', false, () => onCommand('undo'), <Undo2 size={18} color={color(false)} />, !state.canUndo)}
        {btn('redo', false, () => onCommand('redo'), <Redo2 size={18} color={color(false)} />, !state.canRedo)}
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        {btn('bold', state.bold, () => onCommand('toggleBold'), <Bold size={18} color={color(state.bold)} />)}
        {btn('italic', state.italic, () => onCommand('toggleItalic'), <Italic size={18} color={color(state.italic)} />)}
        {btn('underline', state.underline, () => onCommand('toggleUnderline'), <Underline size={18} color={color(state.underline)} />)}
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        {btn('h1', state.h1, () => onCommand('toggleHeading', '1'), <Heading1 size={18} color={color(state.h1)} />)}
        {btn('h2', state.h2, () => onCommand('toggleHeading', '2'), <Heading2 size={18} color={color(state.h2)} />)}
        {btn('p', state.paragraph, () => onCommand('setParagraph'), <Pilcrow size={17} color={color(state.paragraph)} />)}
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        {btn('bullet', state.bulletList, () => onCommand('toggleBulletList'), <List size={18} color={color(state.bulletList)} />)}
        {btn('ordered', state.orderedList, () => onCommand('toggleOrderedList'), <ListOrdered size={18} color={color(state.orderedList)} />)}
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        {btn('alignLeft', state.align === 'left', () => onCommand('setTextAlign', 'left'), <AlignLeft size={18} color={color(state.align === 'left')} />)}
        {btn('alignCenter', state.align === 'center', () => onCommand('setTextAlign', 'center'), <AlignCenter size={18} color={color(state.align === 'center')} />)}
        {btn('alignRight', state.align === 'right', () => onCommand('setTextAlign', 'right'), <AlignRight size={18} color={color(state.align === 'right')} />)}
        {btn('alignJustify', state.align === 'justify', () => onCommand('setTextAlign', 'justify'), <AlignJustify size={18} color={color(state.align === 'justify')} />)}
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        {btn('clear', false, () => onCommand('clearFormatting'), <RemoveFormatting size={18} color={color(false)} />)}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderTopWidth: 1,
  },
  inlineAiBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderBottomWidth: 1,
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  aiBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  aiChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  aiChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 2,
  },
  btn: {
    width: 38,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: {
    opacity: 0.35,
  },
  divider: {
    width: 1,
    height: 22,
    marginHorizontal: 4,
  },
});
