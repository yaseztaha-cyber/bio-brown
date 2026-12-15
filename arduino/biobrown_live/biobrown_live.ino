/*
 * BIO BROWN — live sensor firmware
 * Board: Arduino Uno / Nano (or any board with USB serial)
 *
 * Sends one JSON packet per line, every SAMPLE_INTERVAL_MS, e.g.:
 *   {"ms":12000,"temp":22.40,"rh":76.00,"adc":182}
 *
 * Wiring
 *   DHT11  DATA -> D2   (10 kΩ pull-up from DATA to 5 V)
 *   DHT11  VCC  -> 5 V
 *   DHT11  GND  -> GND
 *   MQ-135 AOUT -> A0
 *   MQ-135 VCC  -> 5 V  (the heater needs 5 V; do not use 3.3 V)
 *   MQ-135 GND  -> GND
 *
 * Library
 *   Install "DHT sensor library" by Adafruit + "Adafruit Unified Sensor"
 *   (Arduino IDE: Tools → Manage Libraries).
 *
 * Then open the BIO BROWN site → Live mode → Connect Arduino, and pick this
 * board's port. Close the Arduino IDE Serial Monitor first: a serial port can
 * only be open in one program at a time.
 */

#include <DHT.h>

const uint8_t DHT_PIN = 2;
const uint8_t DHT_TYPE = DHT11;
const uint8_t MQ135_PIN = A0;
const unsigned long SAMPLE_INTERVAL_MS = 2000;

DHT dht(DHT_PIN, DHT_TYPE);
unsigned long lastSample = 0;
unsigned long startedAt = 0;

// Optional: if you add an HX711 load cell, compute mass loss in % and append
//   Serial.print(",\"mass\":"); Serial.print(massLossPercent, 2);
// to the packet below before the closing brace. The website accepts it.

void setup() {
  Serial.begin(9600);
  dht.begin();
  startedAt = millis();
  delay(1000);
  Serial.println("# BIO BROWN live firmware v1 — one JSON packet per line");
}

void loop() {
  const unsigned long now = millis();
  if (now - lastSample < SAMPLE_INTERVAL_MS) return;
  lastSample = now;

  const float tempC = dht.readTemperature();
  const float humidity = dht.readHumidity();
  const int adc = analogRead(MQ135_PIN);

  if (isnan(tempC) || isnan(humidity)) {
    Serial.println("# DHT11 read failed — check wiring and the pull-up resistor");
    return;
  }

  Serial.print("{\"ms\":");
  Serial.print(now - startedAt);
  Serial.print(",\"temp\":");
  Serial.print(tempC, 2);
  Serial.print(",\"rh\":");
  Serial.print(humidity, 2);
  Serial.print(",\"adc\":");
  Serial.print(adc);
  Serial.println("}");
}
