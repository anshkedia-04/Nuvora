import React from 'react';
import { StyleSheet, Text, TextStyle, View } from 'react-native';
import { TipTapDocument, TipTapNode } from '../../types';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../store/themeStore';

interface AiPreviewRendererProps {
  doc: TipTapDocument;
}

function renderInlineNodes(
  nodes: TipTapNode[] | undefined,
  baseStyle: TextStyle | undefined,
  colors: ThemeColors
): React.ReactNode {
  if (!nodes || nodes.length === 0) return null;

  return nodes.map((node, index) => {
    if (node.type === 'hardBreak') {
      return '\n';
    }
    if (node.type !== 'text' || !node.text) return null;

    const marks = node.marks || [];
    const markStyles: TextStyle[] = [];
    for (const mark of marks) {
      if (mark.type === 'bold') markStyles.push({ fontWeight: '700' });
      if (mark.type === 'italic') markStyles.push({ fontStyle: 'italic' });
      if (mark.type === 'underline') markStyles.push({ textDecorationLine: 'underline' });
      if (mark.type === 'strike') markStyles.push({ textDecorationLine: 'line-through' });
      if (mark.type === 'code') {
        markStyles.push({
          fontFamily: 'monospace',
          backgroundColor: colors.surfaceAlt,
          color: colors.primaryDark,
        });
      }
    }

    return (
      <Text key={index} style={[baseStyle, ...markStyles]}>
        {node.text}
      </Text>
    );
  });
}

export function AiPreviewRenderer({ doc }: AiPreviewRendererProps) {
  const { colors } = useTheme();
  const blocks = doc?.content || [];

  return (
    <View style={styles.container}>
      {blocks.map((node, idx) => {
        switch (node.type) {
          case 'heading': {
            const level = Number(node.attrs?.level || 2);
            const headingStyle: TextStyle = {
              ...(level === 1 ? styles.h1 : level === 2 ? styles.h2 : styles.h3),
              color: colors.text,
            };
            return (
              <Text key={idx} style={headingStyle}>
                {renderInlineNodes(node.content, headingStyle, colors)}
              </Text>
            );
          }
          case 'paragraph': {
            const pStyle: TextStyle = { ...styles.paragraph, color: colors.textSecondary };
            return (
              <Text key={idx} style={pStyle}>
                {renderInlineNodes(node.content, pStyle, colors)}
              </Text>
            );
          }
          case 'bulletList': {
            const lStyle: TextStyle = { ...styles.listText, color: colors.textSecondary };
            return (
              <View key={idx} style={styles.list}>
                {(node.content || []).map((item, i) => (
                  <View key={i} style={styles.listRow}>
                    <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
                    <Text style={lStyle}>
                      {(item.content || []).map((child, ci) => (
                        <React.Fragment key={ci}>
                          {renderInlineNodes(child.content, lStyle, colors)}
                        </React.Fragment>
                      ))}
                    </Text>
                  </View>
                ))}
              </View>
            );
          }
          case 'orderedList': {
            const lStyle: TextStyle = { ...styles.listText, color: colors.textSecondary };
            return (
              <View key={idx} style={styles.list}>
                {(node.content || []).map((item, i) => (
                  <View key={i} style={styles.listRow}>
                    <Text style={[styles.number, { color: colors.primary }]}>{i + 1}.</Text>
                    <Text style={lStyle}>
                      {(item.content || []).map((child, ci) => (
                        <React.Fragment key={ci}>
                          {renderInlineNodes(child.content, lStyle, colors)}
                        </React.Fragment>
                      ))}
                    </Text>
                  </View>
                ))}
              </View>
            );
          }
          case 'blockquote': {
            const bqStyle: TextStyle = { ...styles.blockquoteText, color: colors.textMuted };
            return (
              <View key={idx} style={[styles.blockquote, { borderLeftColor: colors.primaryBorder }]}>
                {(node.content || []).map((child, ci) => (
                  <Text key={ci} style={bqStyle}>
                    {renderInlineNodes(child.content, bqStyle, colors)}
                  </Text>
                ))}
              </View>
            );
          }
          case 'codeBlock':
            return (
              <View key={idx} style={[styles.codeBlock, { backgroundColor: colors.surfaceAlt }]}>
                <Text style={[styles.codeText, { color: colors.text }]}>
                  {(node.content || []).map((c) => c.text || '').join('')}
                </Text>
              </View>
            );
          case 'horizontalRule':
            return <View key={idx} style={[styles.hr, { backgroundColor: colors.border }]} />;
          default:
            return null;
        }
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  h1: {
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24,
    marginTop: 4,
  },
  h2: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
    marginTop: 4,
  },
  h3: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
    marginTop: 2,
  },
  paragraph: {
    fontSize: 14,
    lineHeight: 21,
  },
  list: {
    gap: 4,
    paddingLeft: 4,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bullet: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 21,
  },
  number: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 21,
    minWidth: 18,
  },
  listText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
  },
  blockquote: {
    borderLeftWidth: 3,
    paddingLeft: 10,
    paddingVertical: 2,
  },
  blockquoteText: {
    fontSize: 14,
    fontStyle: 'italic',
    lineHeight: 20,
  },
  codeBlock: {
    borderRadius: 8,
    padding: 10,
  },
  codeText: {
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 18,
  },
  hr: {
    height: 1,
    marginVertical: 4,
  },
});
