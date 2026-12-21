package cl.ufro.adre.service;

import cl.ufro.adre.model.Category;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.util.*;

/** Carga la taxonomía jerárquica desde taxonomy.json (lista cerrada, de cualquier profundidad). */
@Service
public class TaxonomyService {

    private final ObjectMapper mapper;
    private List<Category> roots = List.of();
    private final Map<String, Category> byId = new LinkedHashMap<>();
    private final Map<String, String> rootOf = new HashMap<>();

    public TaxonomyService(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    @PostConstruct
    void load() throws IOException {
        try (InputStream in = new ClassPathResource("taxonomy.json").getInputStream()) {
            roots = mapper.readValue(in, new TypeReference<List<Category>>() {});
        }
        byId.clear();
        rootOf.clear();
        for (Category r : roots) index(r, r.id());
    }

    private void index(Category c, String rootId) {
        byId.put(c.id(), c);
        rootOf.put(c.id(), rootId);
        for (Category child : c.children()) index(child, rootId);
    }

    /** Categorías de primer nivel (con sus hijos anidados). */
    public List<Category> tree() {
        return roots;
    }

    public boolean exists(String id) {
        return byId.containsKey(id);
    }

    /** Id de la categoría raíz a la que pertenece una categoría. */
    public String rootOf(String id) {
        return rootOf.getOrDefault(id, id);
    }

    /** La categoría indicada más todas sus descendientes (para filtrar por una rama). */
    public Set<String> expand(String id) {
        Set<String> out = new HashSet<>();
        Category c = byId.get(id);
        if (c == null) {
            out.add(id);
        } else {
            collect(c, out);
        }
        return out;
    }

    private void collect(Category c, Set<String> out) {
        out.add(c.id());
        for (Category child : c.children()) collect(child, out);
    }
}
