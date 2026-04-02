import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useRef, useState } from "react";
import {
    ActivityIndicator,
    AppState,
    FlatList,
    Keyboard,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    type StyleProp,
    type ViewStyle,
} from "react-native";
import Animated, {
    FadeIn,
    FadeInDown,
    FadeInUp,
} from "react-native-reanimated";
import {
    SafeAreaView,
    useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useAuth } from "../../src/contexts/AuthContext";
import { chatbotService } from "../../src/services/chatbotService";
import {
    BorderRadius,
    Colors,
    Shadows,
    Spacing,
    Typography,
} from "../../src/theme";
import { ChatMessage } from "../../src/types/chat.types";

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  text: "Hello! 👋 I'm your Smart Society assistant. I can help you with:\n\n• Your bills and payments\n• Your complaints status\n• Society rules and amenities\n• And much more!\n\nHow can I help you today?",
  sender: "bot",
  timestamp: new Date(),
};

export default function ChatbotScreen() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const flatListRef = useRef<FlatList>(null);

  const suggestions = chatbotService.getSuggestions();

  React.useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", (event) => {
      if (Platform.OS === "android") {
        const height = event.endCoordinates?.height || 0;
        // Ignore stale or unrealistic heights sometimes emitted after returning from browser/app switch.
        if (height > 0 && height < 600) {
          setKeyboardHeight(height);
        }
      }
      setTimeout(
        () => flatListRef.current?.scrollToEnd({ animated: true }),
        40,
      );
    });
    const hideSub = Keyboard.addListener("keyboardDidHide", () => {
      if (Platform.OS === "android") {
        setKeyboardHeight(0);
      }
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  React.useEffect(() => {
    const appSub = AppState.addEventListener("change", (state) => {
      if (state === "active" && Platform.OS === "android") {
        // Returning from Stripe/browser can leave stale keyboard metrics in Expo Go.
        Keyboard.dismiss();
        // Let Android settle before forcing reset.
        setTimeout(() => {
          setKeyboardHeight(0);
        }, 300);
      }
    });
    return () => appSub.remove();
  }, []);

  const sendMessage = async (text: string) => {
    if (!text.trim()) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      text: text.trim(),
      sender: "user",
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText("");
    setIsTyping(true);

    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      const response = await chatbotService.getResponse(
        text.trim(),
        user?.uid || "",
        user,
      );

      const botMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        text: response,
        sender: "bot",
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (error) {
      const errorMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        text: "Sorry, something went wrong. Please try again!",
        sender: "bot",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsTyping(false);
      setTimeout(
        () => flatListRef.current?.scrollToEnd({ animated: true }),
        200,
      );
    }
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isUser = item.sender === "user";

    return (
      <Animated.View
        entering={FadeInDown.delay(item.id === "welcome" ? 0 : 100).duration(
          400,
        )}
        style={[
          styles.messageBubbleWrapper,
          isUser ? styles.userWrapper : styles.botWrapper,
        ]}
      >
        {!isUser && (
          <LinearGradient
            colors={["#8B5CF6", "#7C3AED"]}
            style={styles.botAvatar}
          >
            <Ionicons name="sparkles" size={16} color="#FFF" />
          </LinearGradient>
        )}

        <View
          style={[
            styles.messageBubble,
            isUser ? styles.userBubble : styles.botBubble,
          ]}
        >
          {isUser ? (
            <LinearGradient
              colors={["#8B5CF6", "#7C3AED"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.userBubbleGradient}
            >
              <Text style={styles.userMessageText}>{item.text}</Text>
            </LinearGradient>
          ) : (
            <Text style={styles.botMessageText}>{item.text}</Text>
          )}
        </View>
      </Animated.View>
    );
  };

  const renderTypingIndicator = () => {
    if (!isTyping) return null;
    return (
      <Animated.View
        entering={FadeIn.duration(300)}
        style={[styles.messageBubbleWrapper, styles.botWrapper]}
      >
        <LinearGradient
          colors={["#8B5CF6", "#7C3AED"]}
          style={styles.botAvatar}
        >
          <Ionicons name="sparkles" size={16} color="#FFF" />
        </LinearGradient>
        <View
          style={[styles.messageBubble, styles.botBubble, styles.typingBubble]}
        >
          <View style={styles.typingDots}>
            <Animated.View
              entering={FadeIn.delay(0).duration(600)}
              style={[styles.dot, { backgroundColor: "#8B5CF6" }]}
            />
            <Animated.View
              entering={FadeIn.delay(200).duration(600)}
              style={[styles.dot, { backgroundColor: "#A78BFA" }]}
            />
            <Animated.View
              entering={FadeIn.delay(400).duration(600)}
              style={[styles.dot, { backgroundColor: "#C4B5FD" }]}
            />
          </View>
        </View>
      </Animated.View>
    );
  };

  const inputBar = (inputWrapperStyle: StyleProp<ViewStyle>) => (
    <View style={inputWrapperStyle}>
      <LinearGradient colors={["#FFFFFF", "#FAFAFA"]} style={styles.inputBar}>
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.textInput}
            placeholder="Type a message..."
            placeholderTextColor={Colors.text.tertiary}
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={500}
            onSubmitEditing={() => sendMessage(inputText)}
            returnKeyType="send"
          />
          <TouchableOpacity
            style={[
              styles.sendButton,
              !inputText.trim() && styles.sendButtonDisabled,
            ]}
            onPress={() => sendMessage(inputText)}
            disabled={!inputText.trim() || isTyping}
            activeOpacity={0.7}
          >
            <LinearGradient
              colors={
                inputText.trim()
                  ? ["#8B5CF6", "#7C3AED"]
                  : ["#D1D5DB", "#D1D5DB"]
              }
              style={styles.sendButtonGradient}
            >
              {isTyping ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Ionicons name="send" size={18} color="#FFF" />
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    </View>
  );

  const messagesList = (
    <FlatList
      ref={flatListRef}
      data={messages}
      renderItem={renderMessage}
      keyExtractor={(item) => item.id}
      style={styles.messagesFlatList}
      contentContainerStyle={[
        styles.messagesList,
        {
          paddingBottom:
            Spacing.xxxl + (Platform.OS === "android" ? keyboardHeight : 0),
        },
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      ListFooterComponent={renderTypingIndicator}
      onContentSizeChange={() =>
        flatListRef.current?.scrollToEnd({ animated: true })
      }
    />
  );

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={["#8B5CF6", "#7C3AED", "#6D28D9"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        <View style={styles.headerCircle1} />
        <View style={styles.headerCircle2} />

        <SafeAreaView edges={["top"]}>
          <Animated.View
            entering={FadeInUp.duration(600)}
            style={styles.header}
          >
            <View style={styles.headerLeft}>
              <LinearGradient
                colors={["rgba(255,255,255,0.25)", "rgba(255,255,255,0.15)"]}
                style={styles.headerIcon}
              >
                <Ionicons name="chatbubbles" size={24} color="#FFF" />
              </LinearGradient>
              <View>
                <Text style={styles.headerTitle}>Smart Assistant</Text>
                <View style={styles.onlineRow}>
                  <View style={styles.onlineDot} />
                  <Text style={styles.headerSubtitle}>
                    Online — Ask me anything
                  </Text>
                </View>
              </View>
            </View>
          </Animated.View>
        </SafeAreaView>
      </LinearGradient>

      {messages.length <= 1 && (
        <Animated.View
          entering={FadeInDown.delay(300).duration(500)}
          style={styles.suggestionsContainer}
        >
          <FlatList
            data={suggestions}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.suggestionsContent}
            keyExtractor={(item, index) => index.toString()}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.chipButton}
                onPress={() => sendMessage(item)}
                activeOpacity={0.7}
              >
                <LinearGradient
                  colors={["#F3E8FF", "#EDE9FE"]}
                  style={styles.chipGradient}
                >
                  <Text style={styles.chipText}>{item}</Text>
                </LinearGradient>
              </TouchableOpacity>
            )}
          />
        </Animated.View>
      )}

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        enabled
        style={styles.chatContainer}
        keyboardVerticalOffset={insets.top}
      >
        {messagesList}
        {inputBar([
          styles.inputBarWrapper,
          Platform.OS === "android"
            ? { marginBottom: keyboardHeight }
            : { paddingBottom: insets.bottom },
        ])}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFB" },
  headerGradient: {
    paddingBottom: Spacing.lg,
    position: "relative",
    overflow: "hidden",
  },
  headerCircle1: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    top: -60,
    right: -40,
  },
  headerCircle2: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    bottom: -20,
    left: -30,
  },
  header: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
    zIndex: 1,
  },
  headerLeft: { flexDirection: "row", alignItems: "center" },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  headerTitle: {
    ...Typography.h4,
    color: Colors.text.inverse,
    fontWeight: "800",
  },
  onlineRow: { flexDirection: "row", alignItems: "center", marginTop: 2 },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#34D399",
    marginRight: 6,
  },
  headerSubtitle: { ...Typography.caption, color: "rgba(255, 255, 255, 0.9)" },
  suggestionsContainer: {
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
  },
  suggestionsContent: { paddingHorizontal: Spacing.lg, gap: Spacing.sm },
  chipButton: { borderRadius: BorderRadius.full, overflow: "hidden" },
  chipGradient: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    borderColor: "#C4B5FD",
  },
  chipText: { ...Typography.caption, color: "#7C3AED", fontWeight: "600" },
  chatContainer: { flex: 1 },
  messagesFlatList: { flex: 1 },
  messagesList: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    paddingBottom: Spacing.sm,
    flexGrow: 1,
  },
  messageBubbleWrapper: {
    flexDirection: "row",
    marginBottom: Spacing.md,
    alignItems: "flex-end",
  },
  userWrapper: { justifyContent: "flex-end" },
  botWrapper: { justifyContent: "flex-start" },
  botAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.sm,
  },
  messageBubble: {
    maxWidth: "78%",
    borderRadius: BorderRadius.lg,
    overflow: "hidden",
  },
  userBubble: { borderBottomRightRadius: 4 },
  botBubble: {
    backgroundColor: "#FFF",
    padding: Spacing.md,
    borderBottomLeftRadius: 4,
    ...Shadows.small,
  },
  userBubbleGradient: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  userMessageText: { ...Typography.body2, color: "#FFF", lineHeight: 22 },
  botMessageText: {
    ...Typography.body2,
    color: Colors.text.primary,
    lineHeight: 22,
  },
  typingBubble: { paddingVertical: Spacing.md, paddingHorizontal: Spacing.lg },
  typingDots: { flexDirection: "row", gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  inputBarWrapper: {
    borderTopWidth: 1,
    borderTopColor: Colors.border.light,
    ...Shadows.medium,
  },
  inputBar: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    backgroundColor: "#F3F4F6",
    borderRadius: BorderRadius.xl,
    paddingLeft: Spacing.md,
    paddingRight: 4,
    paddingVertical: 4,
  },
  textInput: {
    flex: 1,
    ...Typography.body2,
    color: Colors.text.primary,
    maxHeight: 100,
    paddingVertical: Platform.OS === "ios" ? Spacing.sm : Spacing.xs,
  },
  sendButton: { marginLeft: Spacing.sm },
  sendButtonDisabled: { opacity: 0.6 },
  sendButtonGradient: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
});
