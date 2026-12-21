package cl.ufro.adre.web;

import cl.ufro.adre.model.Category;
import cl.ufro.adre.model.Decision;
import cl.ufro.adre.service.DecisionService;
import cl.ufro.adre.service.TaxonomyService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class DecisionController {

    private final DecisionService service;
    private final TaxonomyService taxonomy;

    public DecisionController(DecisionService service, TaxonomyService taxonomy) {
        this.service = service;
        this.taxonomy = taxonomy;
    }

    /** Árbol jerárquico de categorías. */
    @GetMapping("/taxonomy")
    public List<Category> taxonomy() {
        return taxonomy.tree();
    }

    @GetMapping("/statuses")
    public List<String> statuses() {
        return DecisionService.STATUSES;
    }

    @GetMapping("/purposes")
    public List<String> purposes() {
        return DecisionService.PURPOSES;
    }

    @GetMapping("/decisions")
    public List<Decision> search(@RequestParam(required = false) String q,
                                 @RequestParam(required = false) String category,
                                 @RequestParam(required = false) String status, @RequestParam(required = false) String facet, @RequestParam(required = false) String perspective, @RequestParam(required = false) String impact) {
        return service.search(q, category, status, facet, perspective, impact);
    }

    @GetMapping("/decisions/{id}")
    public Decision get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping("/decisions")
    @ResponseStatus(HttpStatus.CREATED)
    public Decision create(@RequestBody Decision d) {
        return service.create(d);
    }

    @PutMapping("/decisions/{id}")
    public Decision update(@PathVariable Long id, @RequestBody Decision d) {
        return service.update(id, d);
    }

    @DeleteMapping("/decisions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }

    @GetMapping("/graph")
    public Map<String, Object> graph() {
        return service.graph();
    }

    @GetMapping("/stats")
    public Map<String, Object> stats() {
        return service.stats();
    }
}
