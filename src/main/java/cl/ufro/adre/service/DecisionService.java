package cl.ufro.adre.service;

import cl.ufro.adre.model.Decision;
import cl.ufro.adre.model.DecisionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
public class DecisionService {

    public static final List<String> STATUSES = List.of("Propuesta", "Adoptada", "Rechazada", "Reemplazada");
    public static final List<String> PURPOSES = List.of("Justificar", "Mejorar", "Evaluar", "Gestionar", "Aprender");

    private final DecisionRepository repo;
    private final TaxonomyService taxonomy;

    public DecisionService(DecisionRepository repo, TaxonomyService taxonomy) {
        this.repo = repo;
        this.taxonomy = taxonomy;
    }

    // ---------- Registro y edición ----------

    @Transactional
    public Decision create(Decision in) {
        validate(in, true);
        normalize(in, null);
        in.id = null;
        in.code = null;
        in.createdAt = LocalDate.now();
        Decision saved = repo.save(in);
        saved.code = String.format("ADR-%03d", saved.id);
        return repo.save(saved);
    }

    /** Actualiza una decisión. El id, el código y el título NO se modifican. */
    @Transactional
    public Decision update(Long id, Decision in) {
        Decision d = get(id);
        validate(in, false);
        normalize(in, id);
        d.status = in.status;
        d.context = in.context;
        d.decision = in.decision;
        d.alternatives = in.alternatives;
        d.consequences = in.consequences;
        d.justification = in.justification;
        d.whatIf = in.whatIf;
        d.whoAffected = in.whoAffected;
        d.whereApplies = in.whereApplies;
        d.whenDecided = in.whenDecided;
        d.primaryDomain=in.primaryDomain; d.category=in.category; d.subcategory=in.subcategory;
        d.secondaryEvidence=in.secondaryEvidence; d.evidence=in.evidence; d.provenance=in.provenance; d.ambiguity=in.ambiguity;
        replace(d.secondaryDomains,in.secondaryDomains); replace(d.facets,in.facets); replace(d.perspectives,in.perspectives); replace(d.impacts,in.impacts);
        replace(d.categories, in.categories);
        replace(d.purposes, in.purposes);
        replace(d.related, in.related);
        return repo.save(d);
    }

    @Transactional
    public void delete(Long id) {
        Decision target = get(id);
        for (Decision other : repo.findAll()) {
            if (other.related.remove(id)) repo.save(other);
        }
        repo.delete(target);
    }

    // ---------- Consulta ----------

    public Decision get(Long id) {
        return repo.findById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "No existe la decisión " + id));
    }

    public List<Decision> search(String q, String category, String status, String facet, String perspective, String impact) {
        String term = q == null ? "" : q.trim().toLowerCase();
        Set<String> allowed = (category == null || category.isBlank()) ? null : taxonomy.expand(category);
        return repo.findAll().stream()
                .filter(d -> allowed == null || d.categories.stream().anyMatch(allowed::contains))
                .filter(d -> facet == null || facet.isBlank() || d.facets.contains(facet))
                .filter(d -> perspective == null || perspective.isBlank() || d.perspectives.contains(perspective))
                .filter(d -> impact == null || impact.isBlank() || d.impacts.stream().anyMatch(k -> impact.equals(k.kind)))
                .filter(d -> status == null || status.isBlank() || d.status.equals(status))
                .filter(d -> term.isEmpty() || matches(d, term))
                .sorted(Comparator.comparing(d -> d.id))
                .collect(Collectors.toList());
    }

    private boolean matches(Decision d, String term) {
        return Stream.of(d.code, d.title, d.context, d.decision, d.justification, d.alternatives,
                        d.consequences, d.provenance, d.ambiguity, d.evidence, d.whatIf, d.whoAffected, d.whereApplies, d.whenDecided)
                .filter(Objects::nonNull)
                .anyMatch(s -> s.toLowerCase().contains(term));
    }

    public long count() {
        return repo.count();
    }

    // ---------- Grafo y estadísticas ----------

    /** Nodos = todas las decisiones (incluidas las aisladas). Aristas = relaciones declaradas. */
    public Map<String, Object> graph() {
        List<Decision> all = repo.findAll();
        Set<Long> ids = all.stream().map(d -> d.id).collect(Collectors.toSet());
        List<Map<String, Object>> nodes = new ArrayList<>();
        List<Map<String, Object>> edges = new ArrayList<>();
        for (Decision d : all) {
            List<String> cats = d.categories.stream().sorted().collect(Collectors.toList());
            Map<String, Object> n = new LinkedHashMap<>();
            n.put("id", d.id);
            n.put("code", d.code);
            n.put("title", d.title);
            n.put("categories", cats);
            n.put("root", d.primaryDomain);
            n.put("status", d.status);
            nodes.add(n);
            for (Long target : d.related) {
                if (ids.contains(target)) edges.add(Map.of("from", d.id, "to", target));
            }
        }
        return Map.of("nodes", nodes, "edges", edges);
    }

    /** byCategory cuenta por categoría de primer nivel; una decisión cuenta una vez por cada rama a la que pertenece. */
    public Map<String, Object> stats() {
        List<Decision> all = repo.findAll();
        Set<Long> ids = all.stream().map(d -> d.id).collect(Collectors.toSet());
        Set<Long> connected = new HashSet<>();
        int edges = 0;
        for (Decision d : all) {
            for (Long t : d.related) {
                if (ids.contains(t)) {
                    edges++;
                    connected.add(d.id);
                    connected.add(t);
                }
            }
        }
        Map<String, Long> byCategory = new LinkedHashMap<>();
        taxonomy.tree().forEach(c -> byCategory.put(c.id(), 0L));
        Map<String, Long> byStatus = new LinkedHashMap<>();
        STATUSES.forEach(s -> byStatus.put(s, 0L));
        for (Decision d : all) {
            byCategory.merge(d.primaryDomain, 1L, Long::sum);
            byStatus.merge(d.status, 1L, Long::sum);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("total", all.size());
        out.put("relations", edges);
        out.put("isolated", all.size() - connected.size());
        out.put("byCategory", byCategory);
        out.put("byStatus", byStatus);
        return out;
    }

    // ---------- Validación y normalización ----------

    private void validate(Decision d, boolean requireTitle) {
        if (requireTitle) require(d.title, "El título es obligatorio.");
        if (d.primaryDomain == null || !d.primaryDomain.matches("D[1-8]")) bad("R2: Selecciona un dominio primario.");
        if (d.category == null || !d.category.matches(d.primaryDomain + "\\.C[1-7]") || !taxonomy.exists(d.category)) bad("R2: Selecciona una categoría del dominio primario.");
        if (d.subcategory != null && !d.subcategory.isBlank() && (!taxonomy.exists(d.subcategory) || !d.subcategory.startsWith(d.category + "."))) bad("Subcategoría incompatible.");
        checkCodes(d.secondaryDomains,"D[1-8]","dominios secundarios");
        if (d.secondaryDomains.contains(d.primaryDomain)) bad("R4: El dominio primario no puede repetirse.");
        if (!d.secondaryDomains.isEmpty()) require(d.secondaryEvidence,"R4: Justifica cada dominio secundario.");
        checkCodes(d.facets,"F[1-5]","facetas"); checkCodes(d.perspectives,"P[1-5]","perspectivas");
        if (!d.facets.isEmpty() || !d.perspectives.isEmpty()) require(d.evidence,"R5: Documenta la evidencia de facetas y perspectivas.");
        require(d.provenance,"R7: La procedencia es obligatoria.");
        if (d.impacts == null) bad("Consecuencias inválidas.");
        for (Decision.Consequence k : d.impacts) {
            if (k == null || k.kind == null || !k.kind.matches("K[1-6]") || !("Prevista".equals(k.timing) || "Observada".equals(k.timing))) bad("R6: Clase y tipo de consecuencia obligatorios.");
            require(k.description,"R6: Describe la consecuencia.");
        }
        if (d.consequences != null && !d.consequences.isBlank()) bad("R6: Registra las consecuencias mediante las filas clasificadas.");
        if (d.purposes == null || !PURPOSES.containsAll(d.purposes)) bad("Propósito inválido.");

        if (d.status == null || !STATUSES.contains(d.status)) bad("Estado no válido.");
        require(d.context, "El contexto es obligatorio (pestaña Detalles).");
        require(d.decision, "La decisión adoptada es obligatoria (pestaña Detalles).");
        require(d.justification, "La justificación es obligatoria (pestaña Explicabilidad).");
    }

    private void checkCodes(Set<String> values,String regex,String field) {
        if(values == null || values.stream().anyMatch(v -> v == null || !v.matches(regex))) bad("Valores inválidos: " + field);
    }
    private void normalize(Decision d, Long selfId) {
        d.categories = new HashSet<>(); d.categories.add(d.primaryDomain); d.categories.add(d.category);
        if(d.subcategory != null && !d.subcategory.isBlank()) d.categories.add(d.subcategory);
        if(d.related == null || d.related.stream().anyMatch(v -> v == null || Objects.equals(v,selfId) || !repo.existsById(v))) bad("Relación inválida.");
        if (d.title != null) d.title = d.title.trim();
        if (d.categories == null) d.categories = new HashSet<>();
        if (d.purposes == null) d.purposes = new HashSet<>();
        d.purposes = d.purposes.stream().filter(PURPOSES::contains).collect(Collectors.toCollection(HashSet::new));
        if (d.related == null) d.related = new HashSet<>();
        d.related = d.related.stream()
                .filter(r -> !r.equals(selfId) && repo.existsById(r))
                .collect(Collectors.toCollection(HashSet::new));
    }

    private <T> void replace(Set<T> target, Set<T> source) {
        target.clear();
        target.addAll(source);
    }

    private void require(String v, String msg) {
        if (v == null || v.isBlank()) bad(msg);
    }

    private void bad(String msg) {
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, msg);
    }
}
