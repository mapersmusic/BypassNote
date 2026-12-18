import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { IconClipboard, IconUpload } from "@/components/icons";
import { colors, fontFamily, FontSize, globalStyles, radii, Spacing } from "@/styles/global";

type Props = {
  visible: boolean;
  onPickFiles: () => void;
  onPasteJson: () => void;
  onClose: () => void;
};

/**
 * Fenêtre « Importer ».
 *
 * Choix entre l'import de fichiers `.bpnote` / `.json` et le collage d'un
 * JSON depuis le presse-papiers : les deux méthodes d'import restent ainsi
 * regroupées sans charger la barre d'actions.
 */
export function ImportPanel({ visible, onPickFiles, onPasteJson, onClose }: Props) {
  return (
    <Modal visible={visible} transparent onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.panel} onPress={() => {}}>
          <View style={styles.head}>
            <Text style={globalStyles.cardTitle}>Importer</Text>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Fermer"
            >
              <Text style={styles.close}>×</Text>
            </Pressable>
          </View>

          <Text style={styles.info}>
            Choisis la source des données à fusionner avec l’espace de travail courant.
          </Text>

          <Pressable
            onPress={onPickFiles}
            accessibilityRole="button"
            style={({ pressed }) => [styles.option, pressed && styles.pressed]}
          >
            <IconUpload size={20} color={colors.primary} />
            <View style={styles.optionText}>
              <Text style={styles.optionLabel}>Importer des fichiers…</Text>
              <Text style={styles.optionDescription}>.bpnote ou .json depuis ton appareil</Text>
            </View>
          </Pressable>

          <Pressable
            onPress={onPasteJson}
            accessibilityRole="button"
            style={({ pressed }) => [styles.option, pressed && styles.pressed]}
          >
            <IconClipboard size={20} color={colors.primary} />
            <View style={styles.optionText}>
              <Text style={styles.optionLabel}>Coller du JSON</Text>
              <Text style={styles.optionDescription}>Le JSON copié dans le presse-papiers</Text>
            </View>
          </Pressable>

          <View style={styles.foot}>
            <Pressable
              onPress={onClose}
              style={[styles.btn, styles.btnGhost]}
              accessibilityRole="button"
            >
              <Text style={styles.btnText}>Annuler</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.three,
  },
  panel: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: colors.header,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    borderRadius: radii.md,
    padding: Spacing.three,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.two,
  },
  close: {
    fontFamily: fontFamily.sans,
    fontSize: 20,
    lineHeight: 24,
    color: colors.text,
  },
  info: {
    fontFamily: fontFamily.sans,
    fontSize: 12,
    lineHeight: 18,
    color: colors.textSecondary,
    marginBottom: Spacing.two,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
    padding: Spacing.two,
    borderRadius: radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    marginBottom: Spacing.two,
  },
  optionText: {
    flex: 1,
  },
  optionLabel: {
    fontFamily: fontFamily.sansMedium,
    fontSize: FontSize.small,
    color: colors.text,
  },
  optionDescription: {
    fontFamily: fontFamily.sans,
    fontSize: FontSize.micro,
    color: colors.textMuted,
    marginTop: 2,
  },
  pressed: {
    opacity: 0.7,
  },
  foot: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: Spacing.one,
  },
  btn: {
    paddingVertical: 5,
    paddingHorizontal: Spacing.three,
    borderRadius: radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  btnGhost: {
    backgroundColor: "transparent",
  },
  btnText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: FontSize.small,
    color: colors.text,
  },
});
