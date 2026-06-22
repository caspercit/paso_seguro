import React, { useEffect, useState, useRef } from "react";
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Animated,
  Dimensions,
  Vibration,
  Platform,
  StatusBar,
  FlatList,
  ScrollView,
} from "react-native";
import { Accelerometer } from "expo-sensors";
import { MaterialIcons } from '@expo/vector-icons';

const { width, height } = Dimensions.get("window");
const WATCH_SIZE = Math.min(width - 40, 380);
const FACE_SIZE = WATCH_SIZE - 40;

export default function HomeScreen() {
  const [pantalla, setPantalla] = useState("inicio");
  const [activo, setActivo] = useState(false);
  const [pasos, setPasos] = useState(0);
  const [distancia, setDistancia] = useState(0);
  const [calorias, setCalorias] = useState(0);
  const [agua, setAgua] = useState(0);
  const [ritmo, setRitmo] = useState(72);
  const [ritmoBase, setRitmoBase] = useState(72);
  const [registros, setRegistros] = useState([]);
  const [ultimoPaso, setUltimoPaso] = useState(0);
  const [nivelEnergia, setNivelEnergia] = useState(85);
  const [error, setError] = useState(null);
  const [horaActual, setHoraActual] = useState(new Date());

  const escalaAnim = useRef(new Animated.Value(1)).current;
  const rotacionAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  const metaPasos = 10000;
  const progreso = Math.min((pasos / metaPasos) * 100, 100);

  // Actualizar hora cada segundo
  useEffect(() => {
    const intervalo = setInterval(() => {
      setHoraActual(new Date());
    }, 1000);
    return () => clearInterval(intervalo);
  }, []);

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: progreso / 100,
      duration: 500,
      useNativeDriver: true,
    }).start();
  }, [progreso]);

  const animarPaso = () => {
    Animated.sequence([
      Animated.timing(escalaAnim, {
        toValue: 1.2,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(escalaAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
    Vibration.vibrate(10);
  };

  useEffect(() => {
    if (activo) {
      Animated.loop(
        Animated.timing(rotacionAnim, {
          toValue: 1,
          duration: 4000,
          useNativeDriver: true,
        })
      ).start();
    } else {
      rotacionAnim.setValue(0);
    }
  }, [activo]);

  const rotacion = rotacionAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  useEffect(() => {
    let subscription;

    const startAccelerometer = async () => {
      try {
        const { status } = await Accelerometer.requestPermissionsAsync();
        if (status !== 'granted') {
          setError('Permiso de acelerómetro denegado');
          return;
        }

        if (activo) {
          Accelerometer.setUpdateInterval(200);
          subscription = Accelerometer.addListener((data) => {
            try {
              const fuerza = Math.sqrt(data.x * data.x + data.y * data.y + data.z * data.z);
              const ahora = Date.now();

              if (fuerza > 1.3 && ahora - ultimoPaso > 400) {
                const nuevosPasos = pasos + 1;
                setPasos(nuevosPasos);
                setDistancia((nuevosPasos * 0.78) / 1000);
                setCalorias(nuevosPasos * 0.045);
                
                const nuevoRitmo = ritmoBase + Math.floor(Math.random() * 20) - 10;
                setRitmo(Math.max(60, Math.min(120, nuevoRitmo)));
                
                setUltimoPaso(ahora);
                animarPaso();

                if (nuevosPasos % 50 === 0) {
                  setNivelEnergia(prev => Math.max(50, prev - 1));
                }
              }
            } catch (error) {
              console.error('Error al procesar datos del acelerómetro:', error);
              setError('Error al procesar datos del acelerómetro');
            }
          });
        }
      } catch (error) {
        console.error('Error al iniciar el acelerómetro:', error);
        setError('Error al iniciar el acelerómetro');
      }
    };

    startAccelerometer();

    return () => {
      if (subscription) {
        subscription.remove();
      }
    };
  }, [activo, pasos, ultimoPaso, ritmoBase]);

  const iniciar = () => {
    try {
      setActivo(true);
      setRitmoBase(72 + Math.floor(Math.random() * 15));
      Vibration.vibrate(20);
      setError(null);
    } catch (error) {
      console.error('Error al iniciar actividad:', error);
      setError('Error al iniciar la actividad');
    }
  };

  const detener = () => {
    try {
      if (!activo) {
        Alert.alert("Sin Actividad", "No hay una caminata activa para detener.");
        return;
      }
      setActivo(false);
      Vibration.vibrate(20);
      Alert.alert(
        "Caminata Finalizada",
        `Total acumulado: ${pasos} pasos.`,
        [{ text: "Aceptar" }]
      );
    } catch (error) {
      console.error('Error al detener actividad:', error);
      setError('Error al detener la actividad');
    }
  };

  const guardar = () => {
    try {
      if (pasos === 0) {
        Alert.alert("Sin Datos", "No hay actividad registrada para guardar.");
        return;
      }

      const nuevoRegistro = {
        id: Date.now(),
        pasos,
        distancia,
        calorias,
        agua,
        ritmo,
        fecha: new Date().toLocaleDateString(),
        hora: new Date().toLocaleTimeString(),
      };

      setRegistros([nuevoRegistro, ...registros]);
      Vibration.vibrate(20);
      Alert.alert(
        "Registro Guardado",
        `${pasos} pasos registrados exitosamente.`,
        [{ text: "Excelente" }]
      );
    } catch (error) {
      console.error('Error al guardar registro:', error);
      setError('Error al guardar el registro');
    }
  };

  const reiniciar = () => {
    Alert.alert(
      "Reiniciar Datos",
      "¿Estás seguro de que deseas reiniciar todas las estadísticas?",
      [
        { text: "Cancelar", style: "cancel" },
        { 
          text: "Reiniciar", 
          style: "destructive",
          onPress: () => {
            try {
              setActivo(false);
              setPasos(0);
              setDistancia(0);
              setCalorias(0);
              setAgua(0);
              setRitmo(72);
              setRitmoBase(72);
              setNivelEnergia(85);
              Vibration.vibrate(30);
              setError(null);
            } catch (error) {
              console.error('Error al reiniciar:', error);
              setError('Error al reiniciar los datos');
            }
          }
        }
      ]
    );
  };

  const simularPaso = () => {
    const nuevosPasos = pasos + 25;
    setPasos(nuevosPasos);
    setDistancia((nuevosPasos * 0.78) / 1000);
    setCalorias(nuevosPasos * 0.045);
    setRitmo(ritmoBase + Math.floor(Math.random() * 20) - 10);
    animarPaso();
    Vibration.vibrate(20);
  };

  // Reloj digital
  const RelojDigital = () => {
    const horas = String(horaActual.getHours()).padStart(2, '0');
    const minutos = String(horaActual.getMinutes()).padStart(2, '0');
    const segundos = String(horaActual.getSeconds()).padStart(2, '0');
    
    return (
      <View style={styles.relojContainer}>
        <Text style={styles.relojHora}>{horas}:{minutos}</Text>
        <Text style={styles.relojSegundos}>{segundos}</Text>
      </View>
    );
  };

  // Agujas del reloj analógico
  const AgujasReloj = () => {
    const horas = horaActual.getHours() % 12;
    const minutos = horaActual.getMinutes();
    const segundos = horaActual.getSeconds();
    
    const horaAngulo = (horas * 30) + (minutos * 0.5);
    const minutoAngulo = minutos * 6;
    const segundoAngulo = segundos * 6;

    return (
      <View style={styles.agujasContainer}>
        <View style={[styles.agujaHora, { transform: [{ rotate: `${horaAngulo}deg` }] }]} />
        <View style={[styles.agujaMinuto, { transform: [{ rotate: `${minutoAngulo}deg` }] }]} />
        <View style={[styles.agujaSegundo, { transform: [{ rotate: `${segundoAngulo}deg` }] }]} />
        <View style={styles.centroReloj} />
      </View>
    );
  };

  // Error Display
  const ErrorDisplay = () => {
    if (!error) return null;
    return (
      <View style={styles.errorContainer}>
        <MaterialIcons name="error-outline" size={12} color="#ef4444" />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity onPress={() => setError(null)}>
          <MaterialIcons name="close" size={12} color="#94a3b8" />
        </TouchableOpacity>
      </View>
    );
  };

  // Navegación tipo Apple Watch - Grid de 4 botones
  const NavegacionGrid = () => {
    const items = [
      { id: 'inicio', icon: 'home', label: 'Inicio', color: '#38bdf8' },
      { id: 'caminata', icon: 'directions-walk', label: 'Caminar', color: '#22c55e' },
      { id: 'salud', icon: 'favorite', label: 'Salud', color: '#ef4444' },
      { id: 'meta', icon: 'flag', label: 'Meta', color: '#f59e0b' },
      { id: 'estadisticas', icon: 'bar-chart', label: 'Stats', color: '#8b5cf6' },
      { id: 'historial', icon: 'history', label: 'Historial', color: '#06b6d4' },
    ];

    return (
      <View style={styles.navegacionGrid}>
        {items.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={[
              styles.gridItem,
              pantalla === item.id && styles.gridItemActivo
            ]}
            onPress={() => setPantalla(item.id)}
          >
            <View style={[
              styles.gridIconWrapper,
              pantalla === item.id && { backgroundColor: item.color + '25' }
            ]}>
              <MaterialIcons 
                name={item.icon} 
                size={pantalla === item.id ? 22 : 18} 
                color={pantalla === item.id ? item.color : '#64748b'} 
              />
            </View>
            <Text style={[
              styles.gridLabel,
              pantalla === item.id && { color: item.color }
            ]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
        
        {/* Botón de reinicio */}
        <TouchableOpacity
          style={styles.gridItem}
          onPress={reiniciar}
        >
          <View style={styles.gridIconWrapper}>
            <MaterialIcons name="refresh" size={18} color="#64748b" />
          </View>
          <Text style={styles.gridLabel}>Reiniciar</Text>
        </TouchableOpacity>
      </View>
    );
  };

  // Esfera del reloj con grid de navegación
  const EsferaReloj = ({ children }) => (
    <View style={styles.esferaContainer}>
      <View style={styles.esfera}>
        <View style={styles.esferaBorder}>
          <View style={styles.esferaFace}>
            <ErrorDisplay />
            <View style={styles.esferaContent}>
              {children}
            </View>
            <NavegacionGrid />
          </View>
        </View>
      </View>
    </View>
  );

  // Pantalla de Inicio - Más información visible
  const InicioReloj = () => (
    <EsferaReloj>
      <RelojDigital />
      <AgujasReloj />
      
      <View style={styles.inicioContainer}>
        <View style={styles.inicioStats}>
          <View style={styles.inicioStat}>
            <Text style={styles.inicioStatValue}>{pasos.toLocaleString()}</Text>
            <Text style={styles.inicioStatLabel}>Pasos</Text>
          </View>
          <View style={styles.inicioStat}>
            <Text style={styles.inicioStatValue}>{distancia.toFixed(1)}km</Text>
            <Text style={styles.inicioStatLabel}>Distancia</Text>
          </View>
          <View style={styles.inicioStat}>
            <Text style={styles.inicioStatValue}>{calorias.toFixed(0)}</Text>
            <Text style={styles.inicioStatLabel}>Calorías</Text>
          </View>
          <View style={styles.inicioStat}>
            <Text style={styles.inicioStatValue}>{ritmo}BPM</Text>
            <Text style={styles.inicioStatLabel}>Ritmo</Text>
          </View>
        </View>
        
        <View style={styles.inicioMeta}>
          <View style={styles.inicioMetaBarra}>
            <View style={[styles.inicioMetaFill, { width: `${progreso}%` }]} />
          </View>
          <Text style={styles.inicioMetaText}>
            {Math.round(progreso)}% de meta diaria
          </Text>
        </View>

        <View style={styles.inicioEstado}>
          <View style={[styles.inicioDot, activo && styles.inicioDotActive]} />
          <Text style={styles.inicioEstadoText}>
            {activo ? '🟢 Caminando' : '⚪ Listo'}
          </Text>
          {activo && (
            <TouchableOpacity style={styles.inicioBoton} onPress={detener}>
              <Text style={styles.inicioBotonText}>Detener</Text>
            </TouchableOpacity>
          )}
          {!activo && (
            <TouchableOpacity style={[styles.inicioBoton, styles.inicioBotonVerde]} onPress={iniciar}>
              <Text style={styles.inicioBotonText}>Iniciar</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </EsferaReloj>
  );

  // Pantalla de Caminata
  const CaminataReloj = () => (
    <EsferaReloj>
      <View style={styles.caminataContainer}>
        <Text style={styles.caminataTitulo}>🚶 Contador de Pasos</Text>
        <Text style={styles.caminataNumero}>{pasos.toLocaleString()}</Text>
        
        <View style={styles.caminataInfo}>
          <View style={styles.caminataInfoItem}>
            <Text style={styles.caminataInfoValor}>{distancia.toFixed(2)}km</Text>
            <Text style={styles.caminataInfoLabel}>Distancia</Text>
          </View>
          <View style={styles.caminataInfoItem}>
            <Text style={styles.caminataInfoValor}>{calorias.toFixed(0)}cal</Text>
            <Text style={styles.caminataInfoLabel}>Calorías</Text>
          </View>
          <View style={styles.caminataInfoItem}>
            <Text style={styles.caminataInfoValor}>{Math.round((pasos / metaPasos) * 100)}%</Text>
            <Text style={styles.caminataInfoLabel}>Progreso</Text>
          </View>
        </View>

        <View style={styles.caminataBarra}>
          <View style={[styles.caminataBarraFill, { width: `${Math.min((pasos / metaPasos) * 100, 100)}%` }]} />
        </View>
        
        <View style={styles.caminataBotones}>
          <TouchableOpacity style={[styles.caminataBoton, styles.caminataBotonVerde]} onPress={iniciar}>
            <MaterialIcons name="play-arrow" size={16} color="#fff" />
            <Text style={styles.caminataBotonText}>Iniciar</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.caminataBoton, styles.caminataBotonRojo]} onPress={detener}>
            <MaterialIcons name="pause" size={16} color="#fff" />
            <Text style={styles.caminataBotonText}>Detener</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.caminataBoton, styles.caminataBotonAzul]} onPress={simularPaso}>
            <MaterialIcons name="bolt" size={16} color="#fff" />
            <Text style={styles.caminataBotonText}>Simular</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.caminataBoton, styles.caminataBotonMorado]} onPress={guardar}>
            <MaterialIcons name="save" size={16} color="#fff" />
            <Text style={styles.caminataBotonText}>Guardar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </EsferaReloj>
  );

  // Pantalla de Salud
  const SaludReloj = () => (
    <EsferaReloj>
      <View style={styles.saludContainer}>
        <Text style={styles.saludTitulo}>❤️ Monitoreo de Salud</Text>
        
        <View style={styles.saludGrid}>
          <View style={styles.saludCard}>
            <MaterialIcons name="favorite" size={24} color="#ef4444" />
            <Text style={styles.saludCardValor}>{ritmo}</Text>
            <Text style={styles.saludCardLabel}>BPM</Text>
          </View>
          
          <View style={styles.saludCard}>
            <MaterialIcons name="water-drop" size={24} color="#3b82f6" />
            <Text style={styles.saludCardValor}>{agua}</Text>
            <Text style={styles.saludCardLabel}>Vasos de agua</Text>
            <TouchableOpacity style={styles.saludCardBoton} onPress={() => setAgua(agua + 1)}>
              <Text style={styles.saludCardBotonText}>+1</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.saludCard}>
            <MaterialIcons name="battery-charging-full" size={24} color="#22c55e" />
            <Text style={styles.saludCardValor}>{nivelEnergia}%</Text>
            <Text style={styles.saludCardLabel}>Energía</Text>
            <View style={styles.saludBarra}>
              <View style={[styles.saludBarraFill, { width: `${nivelEnergia}%` }]} />
            </View>
          </View>
        </View>
      </View>
    </EsferaReloj>
  );

  // Pantalla de Meta
  const MetaReloj = () => (
    <EsferaReloj>
      <View style={styles.metaContainer}>
        <Text style={styles.metaTitulo}>🎯 Meta Diaria</Text>
        <Text style={styles.metaNumero}>{pasos.toLocaleString()}</Text>
        <Text style={styles.metaObjetivo}>de {metaPasos.toLocaleString()} pasos</Text>
        
        <View style={styles.metaBarraGrande}>
          <View style={[styles.metaBarraGrandeFill, { width: `${progreso}%` }]} />
        </View>
        
        <Text style={styles.metaPorcentaje}>{progreso.toFixed(1)}% completado</Text>
        
        {pasos >= metaPasos && (
          <View style={styles.metaCompletada}>
            <MaterialIcons name="check-circle" size={20} color="#22c55e" />
            <Text style={styles.metaCompletadaText}>¡Objetivo Alcanzado! 🎉</Text>
          </View>
        )}
        
        <View style={styles.metaStats}>
          <View style={styles.metaStat}>
            <Text style={styles.metaStatValue}>{Math.floor(pasos / 1000)}k</Text>
            <Text style={styles.metaStatLabel}>Kilopasos</Text>
          </View>
          <View style={styles.metaStat}>
            <Text style={styles.metaStatValue}>{Math.floor((pasos / metaPasos) * 100)}%</Text>
            <Text style={styles.metaStatLabel}>Progreso</Text>
          </View>
          <View style={styles.metaStat}>
            <Text style={styles.metaStatValue}>{Math.ceil(Math.max(0, metaPasos - pasos) / 1000)}k</Text>
            <Text style={styles.metaStatLabel}>Restantes</Text>
          </View>
        </View>
      </View>
    </EsferaReloj>
  );

  // Pantalla de Estadísticas
  const EstadisticasReloj = () => (
    <EsferaReloj>
      <View style={styles.estadisticasContainer}>
        <Text style={styles.estadisticasTitulo}>📊 Estadísticas</Text>
        <ScrollView 
          style={styles.estadisticasScroll}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.estadisticasGrid}>
            <View style={styles.estadisticaCard}>
              <MaterialIcons name="directions-walk" size={20} color="#22c55e" />
              <Text style={styles.estadisticaValor}>{pasos.toLocaleString()}</Text>
              <Text style={styles.estadisticaLabel}>Pasos</Text>
            </View>
            <View style={styles.estadisticaCard}>
              <MaterialIcons name="place" size={20} color="#06b6d4" />
              <Text style={styles.estadisticaValor}>{distancia.toFixed(2)}km</Text>
              <Text style={styles.estadisticaLabel}>Distancia</Text>
            </View>
            <View style={styles.estadisticaCard}>
              <MaterialIcons name="local-fire-department" size={20} color="#f97316" />
              <Text style={styles.estadisticaValor}>{calorias.toFixed(0)}</Text>
              <Text style={styles.estadisticaLabel}>Calorías</Text>
            </View>
            <View style={styles.estadisticaCard}>
              <MaterialIcons name="favorite" size={20} color="#ef4444" />
              <Text style={styles.estadisticaValor}>{ritmo}BPM</Text>
              <Text style={styles.estadisticaLabel}>Ritmo</Text>
            </View>
            <View style={styles.estadisticaCard}>
              <MaterialIcons name="water-drop" size={20} color="#3b82f6" />
              <Text style={styles.estadisticaValor}>{agua}</Text>
              <Text style={styles.estadisticaLabel}>Agua</Text>
            </View>
            <View style={styles.estadisticaCard}>
              <MaterialIcons name="battery-charging-full" size={20} color="#22c55e" />
              <Text style={styles.estadisticaValor}>{nivelEnergia}%</Text>
              <Text style={styles.estadisticaLabel}>Energía</Text>
            </View>
            <View style={styles.estadisticaCard}>
              <MaterialIcons name="flag" size={20} color="#f59e0b" />
              <Text style={styles.estadisticaValor}>{progreso.toFixed(0)}%</Text>
              <Text style={styles.estadisticaLabel}>Meta</Text>
            </View>
            <View style={styles.estadisticaCard}>
              <MaterialIcons name="history" size={20} color="#8b5cf6" />
              <Text style={styles.estadisticaValor}>{registros.length}</Text>
              <Text style={styles.estadisticaLabel}>Registros</Text>
            </View>
          </View>
        </ScrollView>
      </View>
    </EsferaReloj>
  );

  // Pantalla de Historial
  const HistorialReloj = () => (
    <EsferaReloj>
      <View style={styles.historialContainer}>
        <Text style={styles.historialTitulo}>📝 Historial</Text>
        {registros.length === 0 ? (
          <View style={styles.historialVacio}>
            <MaterialIcons name="inbox" size={40} color="#475569" />
            <Text style={styles.historialVacioText}>Sin registros</Text>
            <Text style={styles.historialVacioSub}>Comienza a caminar</Text>
          </View>
        ) : (
          <FlatList
            data={registros}
            keyExtractor={(item) => item.id.toString()}
            renderItem={({ item, index }) => (
              <View style={styles.historialItem}>
                <View style={styles.historialItemHeader}>
                  <Text style={styles.historialItemTitle}>#{index + 1}</Text>
                  <Text style={styles.historialItemDate}>{item.fecha}</Text>
                </View>
                <View style={styles.historialItemStats}>
                  <View style={styles.historialItemStat}>
                    <Text style={styles.historialItemStatValue}>{item.pasos}</Text>
                    <Text style={styles.historialItemStatLabel}>pasos</Text>
                  </View>
                  <View style={styles.historialItemStat}>
                    <Text style={styles.historialItemStatValue}>{item.distancia.toFixed(2)}</Text>
                    <Text style={styles.historialItemStatLabel}>km</Text>
                  </View>
                  <View style={styles.historialItemStat}>
                    <Text style={styles.historialItemStatValue}>{item.calorias.toFixed(0)}</Text>
                    <Text style={styles.historialItemStatLabel}>cal</Text>
                  </View>
                </View>
              </View>
            )}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </EsferaReloj>
  );

  // Cambiar entre pantallas
  const renderContenido = () => {
    switch(pantalla) {
      case 'inicio': return <InicioReloj />;
      case 'caminata': return <CaminataReloj />;
      case 'salud': return <SaludReloj />;
      case 'meta': return <MetaReloj />;
      case 'estadisticas': return <EstadisticasReloj />;
      case 'historial': return <HistorialReloj />;
      default: return <InicioReloj />;
    }
  };

  return (
    <View style={styles.contenedor}>
      <StatusBar barStyle="light-content" backgroundColor="#0a0a0a" />
      
      {/* Correa superior del reloj */}
      <View style={styles.correaSuperior} />
      
      {/* Caja del reloj */}
      <View style={styles.cajaReloj}>
        {/* Corona digital */}
        <View style={styles.corona} />
        
        {/* Contenido de la esfera */}
        {renderContenido()}
      </View>
      
      {/* Correa inferior */}
      <View style={styles.correaInferior} />
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: "#0a0a0a",
    alignItems: "center",
    justifyContent: "center",
  },
  correaSuperior: {
    width: 55,
    height: 30,
    backgroundColor: "#1a1a1a",
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    borderWidth: 2,
    borderColor: "#2a2a2a",
    marginBottom: -2,
  },
  correaInferior: {
    width: 55,
    height: 30,
    backgroundColor: "#1a1a1a",
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
    borderWidth: 2,
    borderColor: "#2a2a2a",
    marginTop: -2,
  },
  cajaReloj: {
    width: WATCH_SIZE,
    height: WATCH_SIZE,
    borderRadius: WATCH_SIZE / 2,
    backgroundColor: "#1a1a1a",
    borderWidth: 4,
    borderColor: "#2a2a2a",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 15,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  corona: {
    position: "absolute",
    right: -12,
    top: WATCH_SIZE * 0.4,
    width: 16,
    height: 36,
    backgroundColor: "#2a2a2a",
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
    borderWidth: 1,
    borderColor: "#3a3a3a",
  },
  esferaContainer: {
    width: FACE_SIZE,
    height: FACE_SIZE,
    borderRadius: FACE_SIZE / 2,
    backgroundColor: "#000000",
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#2a2a2a",
  },
  esfera: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 3,
  },
  esferaBorder: {
    flex: 1,
    width: "100%",
    borderRadius: FACE_SIZE / 2,
    backgroundColor: "#0a0a0a",
    borderWidth: 1,
    borderColor: "#1a1a1a",
  },
  esferaFace: {
    flex: 1,
    alignItems: "center",
    justifyContent: "space-between",
    padding: 4,
  },
  esferaContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  relojContainer: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  relojHora: {
    color: "#ffffff",
    fontSize: 28,
    fontWeight: "200",
    letterSpacing: 3,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  relojSegundos: {
    color: "#38bdf8",
    fontSize: 9,
    opacity: 0.7,
    position: "absolute",
    right: -14,
    top: 5,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  agujasContainer: {
    position: "absolute",
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  agujaHora: {
    position: "absolute",
    width: 2.5,
    height: 28,
    backgroundColor: "#ffffff",
    borderRadius: 2,
    transform: [{ rotate: "0deg" }],
    top: "50%",
    marginTop: -28,
  },
  agujaMinuto: {
    position: "absolute",
    width: 2,
    height: 38,
    backgroundColor: "#94a3b8",
    borderRadius: 1.5,
    transform: [{ rotate: "0deg" }],
    top: "50%",
    marginTop: -38,
  },
  agujaSegundo: {
    position: "absolute",
    width: 1.5,
    height: 44,
    backgroundColor: "#ef4444",
    borderRadius: 1,
    transform: [{ rotate: "0deg" }],
    top: "50%",
    marginTop: -44,
  },
  centroReloj: {
    position: "absolute",
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#38bdf8",
    borderWidth: 2,
    borderColor: "#000000",
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ef444420",
    padding: 3,
    borderRadius: 4,
    marginBottom: 2,
    borderWidth: 1,
    borderColor: "#ef4444",
    width: "100%",
    position: "absolute",
    top: 2,
    zIndex: 10,
  },
  errorText: {
    color: "#ef4444",
    flex: 1,
    marginHorizontal: 4,
    fontSize: 8,
  },
  // Navegación en Grid - NUEVO DISEÑO
  navegacionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-around",
    alignItems: "center",
    width: "100%",
    paddingHorizontal: 2,
    paddingVertical: 4,
    backgroundColor: "rgba(255,255,255,0.02)",
    borderTopWidth: 1,
    borderTopColor: "#1a1a1a",
  },
  gridItem: {
    alignItems: "center",
    paddingVertical: 2,
    paddingHorizontal: 4,
    borderRadius: 6,
    minWidth: 40,
  },
  gridItemActivo: {
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  gridIconWrapper: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  gridLabel: {
    color: "#64748b",
    fontSize: 7,
    marginTop: 1,
    textAlign: "center",
  },
  // Pantalla de Inicio mejorada
  inicioContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    padding: 2,
  },
  inicioStats: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-around",
    width: "100%",
    marginVertical: 4,
  },
  inicioStat: {
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: 4,
    borderRadius: 6,
    minWidth: 50,
  },
  inicioStatValue: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "bold",
  },
  inicioStatLabel: {
    color: "#94a3b8",
    fontSize: 6,
    marginTop: 1,
  },
  inicioMeta: {
    width: "90%",
    marginVertical: 4,
  },
  inicioMetaBarra: {
    width: "100%",
    height: 4,
    backgroundColor: "#1a1a1a",
    borderRadius: 2,
    overflow: "hidden",
  },
  inicioMetaFill: {
    height: "100%",
    backgroundColor: "#22c55e",
    borderRadius: 2,
  },
  inicioMetaText: {
    color: "#94a3b8",
    fontSize: 7,
    textAlign: "center",
    marginTop: 2,
  },
  inicioEstado: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
  },
  inicioDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#ef4444",
  },
  inicioDotActive: {
    backgroundColor: "#22c55e",
  },
  inicioEstadoText: {
    color: "#94a3b8",
    fontSize: 8,
  },
  inicioBoton: {
    backgroundColor: "#dc2626",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  inicioBotonVerde: {
    backgroundColor: "#16a34a",
  },
  inicioBotonText: {
    color: "#ffffff",
    fontSize: 8,
    fontWeight: "bold",
  },
  // Pantalla de Caminata mejorada
  caminataContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    padding: 4,
  },
  caminataTitulo: {
    color: "#94a3b8",
    fontSize: 9,
    marginBottom: 2,
  },
  caminataNumero: {
    color: "#ffffff",
    fontSize: 28,
    fontWeight: "bold",
  },
  caminataInfo: {
    flexDirection: "row",
    justifyContent: "space-around",
    width: "100%",
    marginVertical: 4,
  },
  caminataInfoItem: {
    alignItems: "center",
  },
  caminataInfoValor: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "bold",
  },
  caminataInfoLabel: {
    color: "#94a3b8",
    fontSize: 6,
    marginTop: 1,
  },
  caminataBarra: {
    width: "80%",
    height: 4,
    backgroundColor: "#1a1a1a",
    borderRadius: 2,
    overflow: "hidden",
    marginVertical: 4,
  },
  caminataBarraFill: {
    height: "100%",
    backgroundColor: "#22c55e",
    borderRadius: 2,
  },
  caminataBotones: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    justifyContent: "center",
    marginTop: 4,
  },
  caminataBoton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#2a2a2a",
    gap: 4,
  },
  caminataBotonText: {
    color: "#ffffff",
    fontSize: 8,
    fontWeight: "bold",
  },
  caminataBotonVerde: {
    backgroundColor: "#16a34a",
  },
  caminataBotonRojo: {
    backgroundColor: "#dc2626",
  },
  caminataBotonAzul: {
    backgroundColor: "#2563eb",
  },
  caminataBotonMorado: {
    backgroundColor: "#7c3aed",
  },
  // Pantalla de Salud mejorada
  saludContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    padding: 4,
  },
  saludTitulo: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "bold",
    marginBottom: 4,
  },
  saludGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-around",
    width: "100%",
    gap: 4,
  },
  saludCard: {
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: 8,
    borderRadius: 8,
    alignItems: "center",
    minWidth: 80,
    flex: 1,
    borderWidth: 1,
    borderColor: "#1a1a1a",
  },
  saludCardValor: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 2,
  },
  saludCardLabel: {
    color: "#94a3b8",
    fontSize: 7,
    marginTop: 1,
  },
  saludCardBoton: {
    backgroundColor: "#3b82f6",
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 4,
  },
  saludCardBotonText: {
    color: "#ffffff",
    fontSize: 8,
    fontWeight: "bold",
  },
  saludBarra: {
    width: "100%",
    height: 4,
    backgroundColor: "#1a1a1a",
    borderRadius: 2,
    marginTop: 4,
    overflow: "hidden",
  },
  saludBarraFill: {
    height: "100%",
    backgroundColor: "#22c55e",
    borderRadius: 2,
  },
  // Pantalla de Meta mejorada
  metaContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    padding: 4,
  },
  metaTitulo: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "bold",
    marginBottom: 2,
  },
  metaNumero: {
    color: "#ffffff",
    fontSize: 26,
    fontWeight: "bold",
  },
  metaObjetivo: {
    color: "#94a3b8",
    fontSize: 8,
    marginBottom: 4,
  },
  metaBarraGrande: {
    width: "80%",
    height: 6,
    backgroundColor: "#1a1a1a",
    borderRadius: 3,
    overflow: "hidden",
  },
  metaBarraGrandeFill: {
    height: "100%",
    backgroundColor: "#22c55e",
    borderRadius: 3,
  },
  metaPorcentaje: {
    color: "#22c55e",
    fontSize: 16,
    fontWeight: "bold",
    marginTop: 4,
  },
  metaCompletada: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#22c55e20",
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#22c55e",
    gap: 6,
    marginTop: 4,
  },
  metaCompletadaText: {
    color: "#22c55e",
    fontSize: 11,
    fontWeight: "bold",
  },
  metaStats: {
    flexDirection: "row",
    justifyContent: "space-around",
    width: "100%",
    marginTop: 6,
  },
  metaStat: {
    alignItems: "center",
  },
  metaStatValue: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "bold",
  },
  metaStatLabel: {
    color: "#94a3b8",
    fontSize: 6,
    marginTop: 1,
  },
  // Pantalla de Estadísticas mejorada
  estadisticasContainer: {
    flex: 1,
    alignItems: "center",
    width: "100%",
    padding: 2,
  },
  estadisticasTitulo: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "bold",
    marginBottom: 2,
  },
  estadisticasScroll: {
    flex: 1,
    width: "100%",
  },
  estadisticasGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-around",
    gap: 3,
  },
  estadisticaCard: {
    backgroundColor: "#1a1a2e",
    padding: 6,
    borderRadius: 8,
    alignItems: "center",
    width: "30%",
    borderWidth: 1,
    borderColor: "#2a2a3e",
    marginBottom: 4,
  },
  estadisticaValor: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "bold",
    marginTop: 2,
  },
  estadisticaLabel: {
    color: "#94a3b8",
    fontSize: 6,
    marginTop: 1,
    textAlign: "center",
  },
  // Pantalla de Historial mejorada
  historialContainer: {
    flex: 1,
    alignItems: "center",
    width: "100%",
    padding: 2,
  },
  historialTitulo: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "bold",
    marginBottom: 2,
  },
  historialVacio: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  historialVacioText: {
    color: "#94a3b8",
    fontSize: 12,
    marginTop: 6,
  },
  historialVacioSub: {
    color: "#64748b",
    fontSize: 9,
    marginTop: 2,
  },
  historialItem: {
    backgroundColor: "#1a1a2e",
    padding: 8,
    borderRadius: 8,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: "#2a2a3e",
  },
  historialItemHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  historialItemTitle: {
    color: "#38bdf8",
    fontWeight: "bold",
    fontSize: 9,
  },
  historialItemDate: {
    color: "#94a3b8",
    fontSize: 8,
  },
  historialItemStats: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  historialItemStat: {
    alignItems: "center",
  },
  historialItemStatValue: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "bold",
  },
  historialItemStatLabel: {
    color: "#94a3b8",
    fontSize: 6,
    marginTop: 1,
  },
});