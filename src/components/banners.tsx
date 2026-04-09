import React from "react";
import { View, Text, StyleSheet } from "react-native";

const Banners: React.FC = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.bannerText}>We are sorry for turbulence!</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#ff4d4d",
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  bannerText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "bold",
  },
});

export default Banners;