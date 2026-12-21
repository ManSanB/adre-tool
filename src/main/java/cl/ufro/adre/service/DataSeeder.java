package cl.ufro.adre.service;
import cl.ufro.adre.model.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import java.time.LocalDate;
@Component
public class DataSeeder implements CommandLineRunner {
 private final DecisionRepository repo;
 public DataSeeder(DecisionRepository repo){this.repo=repo;}
 @Override @Transactional public void run(String... args){
 if(repo.count()!=0)return;
 Decision a=seed("Adopción de arquitectura de microservicios orientada a eventos","D1","D1.C1","F1,F4","P3","Descomposición del monolito en microservicios desacoplados impulsados por eventos","Escalar independientemente Inventario y Órdenes","Definición de bounded contexts y comunicación asíncrona","K6","Impacto evolutivo indicado en anexo B");
 Decision b=seed("Uso de Apache Kafka como bus de mensajería asíncrona","D2","D2.C2","F1,F5","P3","Clúster gestionado Kafka para publicación y suscripción","Latencia de eventos de compras inferior a 50 ms y tolerancia a fallos","Brokers con factor de replicación 3","K1,K2","Impactos de ejecución y operación indicados en anexo B");
 Decision c=seed("Persistencia políglota con PostgreSQL y Redis","D3","D3.C2","F1,F2","P4","PostgreSQL para transacciones ACID y Redis para caché","Integridad financiera y reducción de carga de lecturas repetitivas","Separación de bases de datos por microservicio","K1,K3","Impactos de ejecución y financieros indicados en anexo B");
 Decision d=seed("Despliegue sobre clúster gestionado Kubernetes (EKS)","D4","D4.C3","F2,F5","P4","Orquestación de microservicios y consumidores Kafka en Amazon EKS","Autoescalado horizontal ante demanda estacional","Manifiestos con Kustomize y Helm","K2,K3","Impactos operacionales y financieros indicados en anexo B");
 Decision e=seed("OpenTelemetry y Prometheus para observabilidad distribuida","D6",null,"F1","P5","Instrumentación de trazas y métricas en microservicios","Diagnóstico de latencia interservicio","Agentes OpenTelemetry exportando a Prometheus y Grafana","","");
 e.status="Propuesta"; e.ambiguity="Registro experimental incompleto intencionalmente: falta categoría y clase de consecuencia (Anexo B.3).";
 seed("Política de propiedad de servicios por equipos autónomos (Two-Pizza Teams)","D7","D7.C3","F3","P2","Equipos multidisciplinarios pequeños","Reducir bloqueos organizacionales y acelerar despliegue","Responsabilidad completa por servicio","K4","Impacto organizacional indicado en anexo B");
 // Dirección del grafo: padre -> hijo, según cuadro B.1.
 a.related.addAll(Set.of(b.id,c.id)); b.related.add(d.id); c.related.add(d.id); repo.saveAll(List.of(a,b,c,e));
 }
 private Decision seed(String title,String domain,String category,String facets,String perspective,String what,String why,String how,String kinds,String impact){
 Decision d=new Decision(); d.title=title; d.primaryDomain=domain; d.category=category; d.categories.add(domain); if(category!=null)d.categories.add(category);
 d.facets.addAll(Arrays.asList(facets.split(","))); d.perspectives.add(perspective); d.status="Adoptada"; d.context=why; d.decision=what+". Implementación: "+how; d.justification=why; d.alternatives=""; d.provenance="Tesis Avance 3, Anexo B.1–B.3 (NovaMarket)"; d.evidence="Clasificación de referencia del Anexo B; razonamiento: "+why; d.createdAt=LocalDate.now();
 if(!kinds.isBlank())for(String k:kinds.split(",")){Decision.Consequence x=new Decision.Consequence(); x.kind=k;x.timing="Prevista";x.description=impact+"; no consta medición observada.";d.impacts.add(x);}
 d=repo.saveAndFlush(d); d.code=String.format("ADR-%03d",d.id);return repo.save(d);
 }
}
