/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_MQTT_BROKER_URL?: string;
  readonly VITE_MQTT_TOPIC_SUB?: string;
  readonly VITE_MQTT_TOPIC_PUB?: string;
  readonly VITE_MQTT_TOPIC_HISTORY?: string;
  readonly VITE_HISTORY_URL?: string;
  readonly VITE_CONTROL_PIN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
