# ADR-E Tool

## Descripción

ADR-E Tool es un prototipo web desarrollado como parte de un trabajo de titulación de Ingeniería Civil Informática de la Universidad de La Frontera.

Su propósito es proporcionar soporte para la documentación, clasificación, consulta y visualización de decisiones arquitectónicas de software, integrando los elementos de explicabilidad de ADR-E con la taxonomía multidimensional EADT v0.2.

## Funcionalidades principales

- Registro, edición y eliminación de decisiones arquitectónicas.
- Clasificación mediante los ocho dominios de EADT v0.2.
- Selección de categorías y subcategorías mediante ventanas emergentes.
- Incorporación de dominios secundarios.
- Registro de facetas de preocupación y perspectivas arquitectónicas.
- Clasificación de consecuencias previstas y observadas.
- Registro de evidencia, procedencia y ambigüedad.
- Documentación del razonamiento arquitectónico.
- Búsqueda y filtrado de decisiones.
- Visualización mediante un grafo dirigido de relaciones.
- Ajuste automático y manual del encuadre del grafo.
- Visualización de estadísticas e indicadores de completitud.

## Tecnologías utilizadas

| Tecnología | Propósito |

| Java 17 | Desarrollo del servidor |
| Spring Boot 3.3.5 | Implementación de la aplicación web y API REST |
| Spring Data JPA | Acceso y persistencia de datos |
| H2 Database | Base de datos relacional embebida |
| HTML5 y CSS3 | Estructura y presentación de la interfaz |
| JavaScript | Interacción con el usuario |
| vis-network 9.1.9 | Visualización del grafo de relaciones |
| Maven | Gestión de dependencias y construcción del proyecto |

## Requisitos de ejecución

- Java Development Kit (JDK) 17.
- Apache Maven 3.6.3 o superior.
- Navegador web moderno.
- Conexión a Internet para cargar la biblioteca de visualización del grafo.

## Instalación y ejecución

Desde la carpeta raíz del proyecto, donde se encuentra el archivo `pom.xml`, ejecutar:

```bash
mvn clean spring-boot:run
```

Una vez iniciada la aplicación, acceder desde el navegador a: http://localhost:8080

## Estructura del proyecto

```text
src/
└── main/
    ├── java/
    │   └── cl/ufro/adre/
    │       ├── model/
    │       ├── service/
    │       └── web/
    └── resources/
        ├── static/
        │   ├── index.html
        │   ├── app.js
        │   └── style.css
        ├── taxonomy.json
        └── application.properties
pom.xml
README.md
```

## Base de datos

El prototipo utiliza H2 como mecanismo de persistencia relacional.

La base de datos se genera localmente en el directorio `data/` y permite conservar los registros entre ejecuciones.

Cuando el repositorio de decisiones está vacío, la clase DataSeeder incorpora seis decisiones arquitectónicas correspondientes al caso base NovaMarket.

## Taxonomía EADT v0.2

El prototipo incorpora los siguientes componentes de clasificación:

- Ocho dominios arquitectónicos.
- 42 categorías candidatas.
- Subcategorías opcionales.
- Dominios secundarios.
- Cinco grupos de facetas de preocupación.
- Cinco perspectivas arquitectónicas.
- Seis clases de consecuencias.
- Procedencia y ambigüedad.
- Soporte documental y validaciones estructurales asociados a las reglas R1–R7.

Los identificadores internos de las categorías tienen carácter provisional. La pertinencia semántica de la clasificación requiere el juicio profesional del usuario.

## API REST

| Método | Recurso |

| GET | /api/taxonomy |
| GET | /api/statuses |
| GET | /api/purposes |
| GET | /api/decisions |
| GET | /api/decisions/{id} |
| POST | /api/decisions |
| PUT | /api/decisions/{id} |
| DELETE | /api/decisions/{id} |
| GET | /api/graph |
| GET | /api/stats |

La API admite consultas por texto, clasificación jerárquica, estado, faceta, perspectiva y clase de consecuencia.

## Alcance y limitaciones

El prototipo proporciona soporte documental para la explicabilidad de las decisiones arquitectónicas. No genera explicaciones automáticamente ni verifica la validez semántica de las justificaciones registradas.

La versión final incorpora mejoras posteriores a la evaluación exploratoria, entre ellas el perfeccionamiento del mecanismo de autoajuste del grafo. Estas mejoras no fueron sometidas a una nueva evaluación empírica con participantes.

## Control de versiones

Este repositorio contiene la versión final del prototipo.

## Contexto académico

Trabajo de titulación: Diseño de framework para la documentación y clasificación de decisiones arquitectónicas de software explicable (ADR-E).

Carrera: Ingeniería Civil Informática.

Institución: Universidad de La Frontera.