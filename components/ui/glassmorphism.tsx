/**
 * Glassmorphism UI Components
 * Premium frosted glass effect components for TownTap
 */

import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import {
    Image,
    StyleSheet,
    Text,
    TextStyle,
    TouchableOpacity,
    View,
    ViewStyle
} from "react-native";

export interface GlassCardProps {
  children: React.ReactNode;
  intensity?: number;
  style?: ViewStyle;
  blur?: number;
}

export interface GlassButtonProps {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger";
  size?: "small" | "medium" | "large";
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
}

export interface GlassInputProps {
  placeholder?: string;
  value?: string;
  onChangeText?: (text: string) => void;
  icon?: React.ReactNode;
  multiline?: boolean;
  style?: ViewStyle;
}

export interface GlassModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

/**
 * Glassmorphism Card Component
 */
export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  intensity = 0.8,
  style,
  blur = 10,
}) => {
  return (
    <BlurView intensity={intensity * 100} style={[styles.glassCard, style]}>
      <LinearGradient
        colors={["rgba(255, 255, 255, 0.15)", "rgba(255, 255, 255, 0.05)"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.glassCardInner]}
      >
        {children}
      </LinearGradient>
    </BlurView>
  );
};

/**
 * Glassmorphism Button Component
 */
export const GlassButton: React.FC<GlassButtonProps> = ({
  title,
  onPress,
  variant = "primary",
  size = "medium",
  loading = false,
  disabled = false,
  icon,
  style,
}) => {
  const getPrimaryColors = (): [string, string] => {
    switch (variant) {
      case "secondary":
        return ["rgba(100, 100, 150, 0.4)", "rgba(80, 80, 130, 0.4)"];
      case "danger":
        return ["rgba(239, 68, 68, 0.4)", "rgba(220, 38, 38, 0.4)"];
      default:
        return ["rgba(99, 102, 241, 0.4)", "rgba(79, 70, 229, 0.4)"];
    }
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.7}
      style={[getButtonSize(size), style]}
    >
      <BlurView intensity={60} style={styles.glassButtonBlur}>
        <LinearGradient
          colors={getPrimaryColors()}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.glassButtonGradient}
        >
          <View style={styles.glassButtonContent}>
            {icon && <View style={{ marginRight: 8 }}>{icon}</View>}
            <Text style={[styles.glassButtonText, getButtonTextSize(size)]}>
              {loading ? "Loading..." : title}
            </Text>
          </View>
        </LinearGradient>
      </BlurView>
    </TouchableOpacity>
  );
};

/**
 * Premium Card with Image
 */
interface GlassPremiumCardProps {
  image?: string;
  title: string;
  subtitle?: string;
  description?: string;
  badge?: string;
  badgeColor?: string;
  onPress?: () => void;
}

export const GlassPremiumCard: React.FC<GlassPremiumCardProps> = ({
  image,
  title,
  subtitle,
  description,
  badge,
  badgeColor = "#6366F1",
  onPress,
}) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={styles.premiumCard}
    >
      {image && (
        <Image
          source={{ uri: image }}
          style={styles.premiumCardImage}
          blurRadius={2}
        />
      )}
      <LinearGradient
        colors={["rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0.6)"]}
        style={styles.premiumCardOverlay}
      >
        <View style={styles.premiumCardContent}>
          {badge && (
            <View
              style={[styles.premiumCardBadge, { backgroundColor: badgeColor }]}
            >
              <Text style={styles.premiumCardBadgeText}>{badge}</Text>
            </View>
          )}
          <Text style={styles.premiumCardTitle}>{title}</Text>
          {subtitle && (
            <Text style={styles.premiumCardSubtitle}>{subtitle}</Text>
          )}
          {description && (
            <Text style={styles.premiumCardDescription}>{description}</Text>
          )}
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
};

/**
 * Animated Stats Card
 */
interface GlassStatsCardProps {
  icon?: React.ReactNode;
  label: string;
  value: string | number;
  change?: number;
  color?: string;
}

export const GlassStatsCard: React.FC<GlassStatsCardProps> = ({
  icon,
  label,
  value,
  change,
  color = "#6366F1",
}) => {
  return (
    <GlassCard style={styles.statsCard}>
      <View style={styles.statsCardContent}>
        {icon && (
          <View
            style={[styles.statsCardIcon, { backgroundColor: `${color}20` }]}
          >
            {icon}
          </View>
        )}
        <View style={styles.statsCardText}>
          <Text style={styles.statsCardLabel}>{label}</Text>
          <Text style={styles.statsCardValue}>{value}</Text>
          {change !== undefined && (
            <Text
              style={[
                styles.statsCardChange,
                { color: change > 0 ? "#10B981" : "#EF4444" },
              ]}
            >
              {change > 0 ? "↑" : "↓"} {Math.abs(change)}%
            </Text>
          )}
        </View>
      </View>
    </GlassCard>
  );
};

/**
 * Frosted Input Field
 */
export const GlassInput: React.FC<GlassInputProps> = ({
  placeholder,
  value,
  onChangeText,
  icon,
  multiline = false,
  style,
}) => {
  return (
    <View style={styles.inputContainer}>
      {icon && <View style={styles.inputIcon}>{icon}</View>}
      <View style={styles.inputWrapper}>
        <BlurView intensity={30} style={styles.inputBlur}>
          <LinearGradient
            colors={["rgba(255, 255, 255, 0.1)", "rgba(255, 255, 255, 0.05)"]}
            style={styles.inputGradient}
          >
            <Text style={styles.inputField}>{placeholder}</Text>
          </LinearGradient>
        </BlurView>
      </View>
    </View>
  );
};

/**
 * Layered Glassmorphism Background
 */
export const GlassBackground: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  return (
    <LinearGradient
      colors={["#F8FAFC", "#E2E8F0"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.background}
    >
      {/* Decorative blur elements */}
      <View style={[styles.blurBlob, styles.blurBlobTop]} />
      <View style={[styles.blurBlob, styles.blurBlobBottom]} />
      {children}
    </LinearGradient>
  );
};

/**
 * Featured Offer Card
 */
interface GlassFeaturedOfferProps {
  businessName: string;
  discount: string;
  description: string;
  image?: string;
  validUntil: string;
  onPress?: () => void;
}

export const GlassFeaturedOffer: React.FC<GlassFeaturedOfferProps> = ({
  businessName,
  discount,
  description,
  image,
  validUntil,
  onPress,
}) => {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8}>
      <GlassCard style={styles.featuredOfferCard}>
        <LinearGradient
          colors={["#6366F1", "#8B5CF6"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.featuredOfferGradient}
        >
          <View style={styles.featuredOfferContent}>
            <View>
              <Text style={styles.featuredOfferBusiness}>{businessName}</Text>
              <Text style={styles.featuredOfferDiscount}>{discount} OFF</Text>
              <Text style={styles.featuredOfferDescription}>{description}</Text>
            </View>
            <Text style={styles.featuredOfferExpiry}>Until {validUntil}</Text>
          </View>
        </LinearGradient>
      </GlassCard>
    </TouchableOpacity>
  );
};

/**
 * Helper functions
 */
const getButtonSize = (size: string): ViewStyle => {
  switch (size) {
    case "small":
      return { paddingHorizontal: 16, paddingVertical: 8 };
    case "large":
      return { paddingHorizontal: 32, paddingVertical: 16 };
    default:
      return { paddingHorizontal: 24, paddingVertical: 12 };
  }
};

const getButtonTextSize = (size: string): TextStyle => {
  switch (size) {
    case "small":
      return { fontSize: 12 };
    case "large":
      return { fontSize: 18 };
    default:
      return { fontSize: 16 };
  }
};

const styles = StyleSheet.create({
  glassCard: {
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  glassCardInner: {
    padding: 16,
  },
  glassButtonBlur: {
    borderRadius: 12,
    overflow: "hidden",
  },
  glassButtonGradient: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
  },
  glassButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  glassButtonText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 16,
  },
  premiumCard: {
    borderRadius: 20,
    overflow: "hidden",
    height: 240,
  },
  premiumCardImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  premiumCardOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  premiumCardContent: {
    padding: 16,
  },
  premiumCardBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 12,
  },
  premiumCardBadgeText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
  premiumCardTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 4,
  },
  premiumCardSubtitle: {
    color: "rgba(255, 255, 255, 0.8)",
    fontSize: 14,
    marginBottom: 8,
  },
  premiumCardDescription: {
    color: "rgba(255, 255, 255, 0.7)",
    fontSize: 12,
    lineHeight: 18,
  },
  statsCard: {
    marginVertical: 8,
  },
  statsCardContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  statsCardIcon: {
    padding: 12,
    borderRadius: 12,
    marginRight: 16,
  },
  statsCardText: {
    flex: 1,
  },
  statsCardLabel: {
    fontSize: 12,
    color: "#64748B",
    marginBottom: 4,
  },
  statsCardValue: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1E293B",
    marginBottom: 4,
  },
  statsCardChange: {
    fontSize: 12,
    fontWeight: "600",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  inputIcon: {
    marginRight: 12,
  },
  inputWrapper: {
    flex: 1,
  },
  inputBlur: {
    borderRadius: 12,
    overflow: "hidden",
  },
  inputGradient: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  inputField: {
    fontSize: 16,
    color: "#1E293B",
  },
  background: {
    flex: 1,
  },
  blurBlob: {
    position: "absolute",
    borderRadius: 200,
    opacity: 0.1,
  },
  blurBlobTop: {
    width: 300,
    height: 300,
    top: -100,
    left: -100,
    backgroundColor: "#6366F1",
  },
  blurBlobBottom: {
    width: 300,
    height: 300,
    bottom: -100,
    right: -100,
    backgroundColor: "#8B5CF6",
  },
  featuredOfferCard: {
    marginHorizontal: 16,
    marginVertical: 12,
  },
  featuredOfferGradient: {
    padding: 20,
    borderRadius: 16,
  },
  featuredOfferContent: {
    justifyContent: "space-between",
  },
  featuredOfferBusiness: {
    color: "#FFFFFF",
    fontSize: 12,
    opacity: 0.9,
    marginBottom: 8,
  },
  featuredOfferDiscount: {
    color: "#FFFFFF",
    fontSize: 32,
    fontWeight: "700",
    marginBottom: 8,
  },
  featuredOfferDescription: {
    color: "#FFFFFF",
    fontSize: 14,
    opacity: 0.9,
    marginBottom: 12,
  },
  featuredOfferExpiry: {
    color: "#FFFFFF",
    fontSize: 11,
    opacity: 0.7,
  },
});

export default {
  GlassCard,
  GlassButton,
  GlassPremiumCard,
  GlassStatsCard,
  GlassInput,
  GlassBackground,
  GlassFeaturedOffer,
};
